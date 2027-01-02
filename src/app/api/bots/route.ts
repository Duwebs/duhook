import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";
import { readOwnerUid, setOwnerUidCookie } from "@/lib/gh-cookie";

const MAX_BOTS_PER_USER = 5;

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    let { data: bots, error } = await supabase
      .from("bots")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let recoveryDebug: { recovered_count: number; source: string } | undefined;

    // Fallback & backfill: if GitHub reconnect/OAuth switched auth.uid(), recover bots from
    // the signed owner cookie or matching verified email / GitHub identity in auth.users.
    if ((bots ?? []).length === 0) {
      const candidateIds = new Set<string>();
      const cookieOwnerUid = readOwnerUid(request);
      let recoverySource = "";

      if (cookieOwnerUid && cookieOwnerUid !== user.id) {
        candidateIds.add(cookieOwnerUid);
        recoverySource = "owner_cookie";
      }

      const userEmail = (user.email || "").trim().toLowerCase();
      const ghProviderId = String(
        user.user_metadata?.provider_id || user.user_metadata?.sub || ""
      ).trim();

      const { data: listed } = await supabase.auth.admin
        .listUsers({ page: 1, perPage: 200 })
        .catch(() => ({ data: null }));

      for (const other of listed?.users ?? []) {
        if (!other.id || other.id === user.id) continue;
        const otherEmail = (other.email || "").trim().toLowerCase();
        const emailMatch = Boolean(
          userEmail && otherEmail && userEmail === otherEmail
        );
        const ghMatch = Boolean(
          ghProviderId &&
            other.identities?.some(
              (idn) =>
                idn.provider === "github" &&
                String(idn.id || "") === ghProviderId
            )
        );
        if (emailMatch || ghMatch) {
          candidateIds.add(other.id);
          if (!recoverySource) {
            recoverySource = ghMatch ? "github_identity" : "matching_email";
          }
        }
      }

      if (candidateIds.size > 0) {
        const { data: orphanBots } = await supabase
          .from("bots")
          .select("*")
          .in("user_id", Array.from(candidateIds))
          .order("created_at", { ascending: false });

        if ((orphanBots ?? []).length > 0) {
          const recoveredIds = (orphanBots ?? []).map((b) => b.id);
          await supabase
            .from("bots")
            .update({ user_id: user.id })
            .in("id", recoveredIds);
          bots = (orphanBots ?? []).map((b) => ({ ...b, user_id: user.id }));
          recoveryDebug = {
            recovered_count: recoveredIds.length,
            source: recoverySource || "identity_match",
          };
        }
      }
    }

    // Fetch today's update counts per bot and runner_meta
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const botIds = (bots ?? []).map((b) => b.id);
    const [{ data: logs }, { data: metaRows }, { data: gitPushLogs }] =
      await Promise.all([
        supabase
          .from("webhook_logs")
          .select("bot_id")
          .gte("created_at", startOfDay.toISOString()),
        botIds.length > 0
          ? supabase
              .from("bot_state")
              .select("bot_id, state_value")
              .in("bot_id", botIds)
              .eq("telegram_user_id", 0)
              .eq("state_key", "runner_meta")
          : Promise.resolve({ data: [] }),
        botIds.length > 0
          ? supabase
              .from("webhook_logs")
              .select("bot_id, payload_summary, created_at")
              .in("bot_id", botIds)
              .eq("update_type", "git_push")
              .order("created_at", { ascending: false })
              .limit(100)
          : Promise.resolve({ data: [] }),
      ]);

    const latestPushMap: Record<
      string,
      { skipped: boolean; summary: string | null }
    > = {};
    for (const row of gitPushLogs ?? []) {
      if (!latestPushMap[row.bot_id]) {
        const summary = row.payload_summary ?? null;
        latestPushMap[row.bot_id] = {
          skipped: Boolean(summary && summary.startsWith("Skipped")),
          summary,
        };
      }
    }

    const countsMap: Record<string, number> = {};
    for (const row of logs ?? []) {
      countsMap[row.bot_id] = (countsMap[row.bot_id] ?? 0) + 1;
    }

    const isSensitiveKey = (k: string) =>
      /KEY|SECRET|TOKEN|PASSWORD|PASS|AUTH/i.test(k);

    const metaMap: Record<
      string,
      {
        source_type?: "github" | "zip";
        repo_url?: string;
        branch?: string;
        entry_file?: string;
        env_masked?: Record<string, string>;
        secret_keys?: string[];
      }
    > = {};
    for (const row of metaRows ?? []) {
      const val = (row.state_value || {}) as {
        source_type?: "github" | "zip";
        repo_url?: string;
        branch?: string;
        entry_file?: string;
        env_vars?: Record<string, string>;
        secret_keys?: string[];
      };
      const secretSet = new Set(val.secret_keys || []);
      const masked: Record<string, string> = {};
      const resolvedSecrets: string[] = [];
      for (const [k, v] of Object.entries(val.env_vars || {})) {
        const isSec =
          val.secret_keys !== undefined ? secretSet.has(k) : isSensitiveKey(k);
        if (isSec) {
          masked[k] = "••••••••";
          resolvedSecrets.push(k);
        } else {
          masked[k] = String(v);
        }
      }
      metaMap[row.bot_id] = {
        source_type:
          val.source_type || (val.repo_url ? "github" : "zip"),
        repo_url: val.repo_url || "",
        branch: val.branch || "main",
        entry_file: val.entry_file || "bot.py",
        env_masked: masked,
        secret_keys: resolvedSecrets,
      };
    }

    const enriched = (bots ?? []).map((b) => ({
      ...b,
      // Mask token and never expose webhook_secret to client
      bot_token_masked:
        b.bot_token.length > 12
          ? `${b.bot_token.slice(0, 6)}...${b.bot_token.slice(-4)}`
          : "••••••••",
      bot_token: undefined,
      webhook_secret: undefined,
      updates_today: countsMap[b.id] ?? 0,
      source_type:
        metaMap[b.id]?.source_type ||
        (metaMap[b.id]?.repo_url ? "github" : "zip"),
      repo_url: metaMap[b.id]?.repo_url || "",
      branch: metaMap[b.id]?.branch || "main",
      entry_file: metaMap[b.id]?.entry_file || "bot.py",
      env_masked: metaMap[b.id]?.env_masked || {},
      secret_keys: metaMap[b.id]?.secret_keys || [],
      git_branch:
        b.git_branch !== undefined
          ? b.git_branch
          : metaMap[b.id]?.branch || "main",
      auto_deploy: b.auto_deploy !== false,
      deployments_paused: Boolean(b.deployments_paused),
      latest_push_skipped: latestPushMap[b.id]?.skipped ?? false,
      latest_push_summary: latestPushMap[b.id]?.summary ?? null,
    }));

    const res = NextResponse.json({
      bots: enriched,
      ...(recoveryDebug ? { recovery_debug: recoveryDebug } : {}),
    });
    if (enriched.length > 0) {
      setOwnerUidCookie(
        res,
        user.id,
        request.nextUrl.protocol === "https:"
      );
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load bots" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      bot_token,
      webhook_secret,
      target_handler,
      source_type,
      repo_url,
      branch,
      entry_file,
      env_vars,
    } = body;

    if (!name || !bot_token || !webhook_secret) {
      return NextResponse.json(
        { error: "name, bot_token, and webhook_secret are required" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { count } = await supabase
      .from("bots")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if ((count ?? 0) >= MAX_BOTS_PER_USER) {
      return NextResponse.json(
        { error: `Free tier limit reached (max ${MAX_BOTS_PER_USER} bots per account).` },
        { status: 403 }
      );
    }

    const handler = String(target_handler || "default").trim();
    const { data, error } = await supabase
      .from("bots")
      .insert({
        user_id: user.id,
        name: String(name).trim(),
        bot_token: String(bot_token).trim(),
        webhook_secret: String(webhook_secret).trim(),
        target_handler: handler,
        status: handler === "github_runner" ? "ACTIVE" : "PAUSED",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (data && (source_type || repo_url || entry_file || env_vars)) {
      await supabase
        .from("bot_state")
        .upsert(
          {
            bot_id: data.id,
            telegram_user_id: 0,
            state_key: "runner_meta",
            state_value: {
              source_type:
                source_type === "zip" || !repo_url ? "zip" : "github",
              repo_url: String(repo_url || "").trim(),
              branch: String(branch || "main").trim() || "main",
              entry_file: String(entry_file || "bot.py").trim() || "bot.py",
              env_vars:
                env_vars && typeof env_vars === "object" ? env_vars : {},
            },
          },
          { onConflict: "bot_id,telegram_user_id,state_key" }
        )
        .then(() => null);
    }

    return NextResponse.json({ bot: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create bot" },
      { status: 500 }
    );
  }
}
