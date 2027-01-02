import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, BotRecord } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";

export interface GitPushGuardResult {
  allowed: boolean;
  reason:
    | "Allowed"
    | "Skipped (Disconnected)"
    | "Skipped (Auto-deploy off)"
    | "Skipped (Paused)"
    | "Skipped (Branch mismatch)";
}

/**
 * Evaluates whether an incoming Git push should trigger an auto-deploy.
 * Manual Restart Bot / test triggers bypass this guard.
 */
export function evaluateGitPushGuard(
  bot: Pick<BotRecord, "git_branch" | "auto_deploy" | "deployments_paused">,
  pushedBranch: string
): GitPushGuardResult {
  const configuredBranch = bot.git_branch ?? null;
  if (!configuredBranch) {
    return { allowed: false, reason: "Skipped (Disconnected)" };
  }
  if (bot.deployments_paused === true) {
    return { allowed: false, reason: "Skipped (Paused)" };
  }
  if (bot.auto_deploy === false) {
    return { allowed: false, reason: "Skipped (Auto-deploy off)" };
  }
  if (pushedBranch && pushedBranch !== configuredBranch) {
    return { allowed: false, reason: "Skipped (Branch mismatch)" };
  }
  return { allowed: true, reason: "Allowed" };
}

/**
 * PATCH /api/bots/[botId]/deploy-config
 * Updates per-bot git_branch, auto_deploy, or deployments_paused.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ botId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { botId } = await context.params;
    const body = await request.json();
    const updates: Record<string, unknown> = {};

    if ("git_branch" in body) {
      updates.git_branch =
        body.git_branch === null ? null : String(body.git_branch).trim() || null;
    }
    if ("auto_deploy" in body) {
      updates.auto_deploy = Boolean(body.auto_deploy);
    }
    if ("deployments_paused" in body) {
      updates.deployments_paused = Boolean(body.deployments_paused);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid deploy config fields provided" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("bots")
      .update(updates)
      .eq("id", botId)
      .eq("user_id", user.id)
      .select("id, git_branch, auto_deploy, deployments_paused")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, config: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update config" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/bots/[botId]/deploy-config
 * Handles incoming Git push/deploy webhook events with strict guard logic.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ botId: string }> }
) {
  const startTime = Date.now();
  try {
    const { botId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const pushedBranch = String(
      body.branch ?? body.ref?.replace("refs/heads/", "") ?? "main"
    ).trim();
    const commitSha = String(body.commit_sha ?? body.after ?? "")
      .slice(0, 7)
      .trim();

    const supabase = getSupabaseAdmin();
    const { data: bot, error } = await supabase
      .from("bots")
      .select("id, git_branch, auto_deploy, deployments_paused")
      .eq("id", botId)
      .maybeSingle<BotRecord>();

    if (error || !bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const guard = evaluateGitPushGuard(bot, pushedBranch);

    await supabase.from("webhook_logs").insert({
      bot_id: bot.id,
      update_type: "git_push",
      status_code: guard.allowed ? 200 : 202,
      execution_ms: Date.now() - startTime,
      payload_summary: `${guard.reason}${commitSha ? ` · sha:${commitSha}` : ""} (${pushedBranch})`,
    });

    if (!guard.allowed) {
      return NextResponse.json(
        { ok: true, skipped: true, reason: guard.reason, commit_sha: commitSha },
        { status: 202 }
      );
    }

    return NextResponse.json(
      { ok: true, skipped: false, branch: pushedBranch, commit_sha: commitSha },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Deploy webhook failed" },
      { status: 500 }
    );
  }
}
