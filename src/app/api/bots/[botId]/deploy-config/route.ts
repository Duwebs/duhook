import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, BotRecord } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";
import { readGhSession } from "@/lib/gh-cookie";
import {
  ensureGitHubPushWebhook,
  verifyGitHubSignature,
} from "@/lib/github-webhook";
import { deployGitHubRepoToRunner } from "@/lib/runner-deploy";

export const maxDuration = 60;

interface RunnerMeta {
  source_type?: "github" | "zip";
  repo_url?: string;
  branch?: string;
  entry_file?: string;
  public_base_url?: string;
  runner_target?: string;
  env_vars?: Record<string, string>;
  secret_keys?: string[];
  gh_token?: string;
  gh_webhook_secret?: string;
}

interface GitPushGuardResult {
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
function evaluateGitPushGuard(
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

    let webhookSynced: boolean | undefined;
    if (body.auto_deploy === true) {
      const ghSession = readGhSession(request);
      const { data: metaRow } = await supabase
        .from("bot_state")
        .select("state_value")
        .eq("bot_id", botId)
        .eq("telegram_user_id", 0)
        .eq("state_key", "runner_meta")
        .maybeSingle<{ state_value: RunnerMeta }>();

      const prevMeta = metaRow?.state_value || {};
      const ghToken = ghSession?.token || prevMeta.gh_token;
      const ghSecret =
        prevMeta.gh_webhook_secret || crypto.randomBytes(24).toString("hex");

      if (prevMeta.repo_url && ghToken) {
        if (
          ghSession?.token !== prevMeta.gh_token ||
          !prevMeta.gh_webhook_secret
        ) {
          await supabase
            .from("bot_state")
            .upsert(
              {
                bot_id: botId,
                telegram_user_id: 0,
                state_key: "runner_meta",
                state_value: {
                  ...prevMeta,
                  gh_token: ghToken,
                  gh_webhook_secret: ghSecret,
                },
              },
              { onConflict: "bot_id,telegram_user_id,state_key" }
            )
            .then(() => null);
        }
        const hookRes = await ensureGitHubPushWebhook({
          repoUrl: prevMeta.repo_url,
          ghToken,
          callbackUrl: `${request.nextUrl.origin}/api/bots/${botId}/deploy-config`,
          secret: ghSecret,
        });
        webhookSynced = hookRes.ok;
      }
    }

    return NextResponse.json({
      ok: true,
      config: data,
      ...(webhookSynced !== undefined ? { webhook_synced: webhookSynced } : {}),
    });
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
    const rawBody = await request.text();
    const ghEvent = request.headers.get("x-github-event") || "";
    const ghSig = request.headers.get("x-hub-signature-256");

    let body: Record<string, unknown> = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      body = {};
    }

    const pushedBranch = String(
      body.branch ??
        (typeof body.ref === "string"
          ? body.ref.replace("refs/heads/", "")
          : "main")
    ).trim();
    const commitSha = String(body.commit_sha ?? body.after ?? "")
      .slice(0, 7)
      .trim();

    const supabase = getSupabaseAdmin();
    const [{ data: bot, error }, { data: metaRow }] = await Promise.all([
      supabase
        .from("bots")
        .select("id, bot_token, git_branch, auto_deploy, deployments_paused")
        .eq("id", botId)
        .maybeSingle<BotRecord & { bot_token?: string }>(),
      supabase
        .from("bot_state")
        .select("state_value")
        .eq("bot_id", botId)
        .eq("telegram_user_id", 0)
        .eq("state_key", "runner_meta")
        .maybeSingle<{ state_value: RunnerMeta }>(),
    ]);

    if (error || !bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const meta = metaRow?.state_value || {};
    if (
      ghEvent &&
      meta.gh_webhook_secret &&
      !verifyGitHubSignature(rawBody, ghSig, meta.gh_webhook_secret)
    ) {
      return NextResponse.json(
        { error: "Invalid GitHub webhook signature" },
        { status: 401 }
      );
    }

    if (ghEvent === "ping") {
      return NextResponse.json({ ok: true, pong: true }, { status: 200 });
    }

    const guard = evaluateGitPushGuard(bot, pushedBranch);
    if (!guard.allowed) {
      await supabase.from("webhook_logs").insert({
        bot_id: bot.id,
        update_type: "git_push",
        status_code: 202,
        execution_ms: Date.now() - startTime,
        payload_summary: `${guard.reason}${commitSha ? ` · sha:${commitSha}` : ""} (${pushedBranch})`,
      });
      return NextResponse.json(
        { ok: true, skipped: true, reason: guard.reason, commit_sha: commitSha },
        { status: 202 }
      );
    }

    const repoUrl = String(meta.repo_url || "").trim();
    const botToken = String(bot.bot_token || "").trim();
    if (!repoUrl || !botToken) {
      await supabase.from("webhook_logs").insert({
        bot_id: bot.id,
        update_type: "git_push",
        status_code: 400,
        execution_ms: Date.now() - startTime,
        payload_summary: `Missing repo_url or bot_token (${pushedBranch})`,
      });
      return NextResponse.json(
        { ok: false, error: "Bot is missing repo_url or bot_token" },
        { status: 400 }
      );
    }

    const { result } = await deployGitHubRepoToRunner({
      botToken,
      repoUrl,
      entryFile: String(meta.entry_file || "bot.py").trim() || "bot.py",
      envVars: meta.env_vars || {},
      publicBaseUrl: meta.public_base_url || meta.runner_target || "",
      ghToken: meta.gh_token || null,
    });
    const failed = result.startsWith("ERROR:");

    await supabase.from("webhook_logs").insert({
      bot_id: bot.id,
      update_type: "git_push",
      status_code: failed ? 502 : 200,
      execution_ms: Date.now() - startTime,
      payload_summary: `${failed ? "Deploy failed" : "Auto-deployed"}${commitSha ? ` · sha:${commitSha}` : ""} (${pushedBranch})`,
    });

    if (failed) {
      return NextResponse.json(
        { ok: false, error: result, branch: pushedBranch, commit_sha: commitSha },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        skipped: false,
        deployed: true,
        branch: pushedBranch,
        commit_sha: commitSha,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Deploy webhook failed" },
      { status: 500 }
    );
  }
}
