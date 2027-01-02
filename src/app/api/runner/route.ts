import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { deleteWebhook, setWebhook } from "@/lib/telegram";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";
import { readGhSession } from "@/lib/gh-cookie";
import { ensureGitHubPushWebhook } from "@/lib/github-webhook";
import {
  callGradioApi,
  deployGitHubRepoToRunner,
  makeRunnerId,
  resolveRunnerBaseUrl,
} from "@/lib/runner-deploy";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const action = body.action || "deploy";

    const isSafeEntry = (entry: string) =>
      entry.length > 0 &&
      entry.length <= 120 &&
      !entry.includes("..") &&
      !entry.startsWith("/") &&
      !entry.includes("\\");

    if (action === "stop") {
      const result = await callGradioApi("stop", [body.bot_id]);
      return NextResponse.json({ bot_id: body.bot_id, result });
    }

    if (action === "logs") {
      let runnerId = body.bot_id;
      if (body.supabase_bot_id) {
        const { data: bot } = await getSupabaseAdmin()
          .from("bots")
          .select("bot_token")
          .eq("id", body.supabase_bot_id)
          .eq("user_id", user.id)
          .maybeSingle<{ bot_token: string }>();
        if (!bot) {
          return NextResponse.json({ error: "Bot not found" }, { status: 404 });
        }
        runnerId = makeRunnerId(bot.bot_token);
      }
      const result = await callGradioApi("logs", [runnerId]);
      return NextResponse.json({ bot_id: runnerId, logs: result });
    }

    const sanitizeEnvVars = (raw: unknown): Record<string, string> => {
      if (!raw || typeof raw !== "object") return {};
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const key = k.trim();
        if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && key !== "PATH") {
          out[key] = String(v ?? "");
        }
      }
      return out;
    };

    if (action === "deploy_zip") {
      const zipBase64 = String(body.zip_base64 || "").trim();
      const botToken = String(body.bot_token || "").trim();
      const entryFile = String(body.entry_file || "bot.py").trim() || "bot.py";
      const envVars = sanitizeEnvVars(body.env_vars);

      if (!zipBase64 || !botToken) {
        return NextResponse.json(
          { error: "zip_base64 and bot_token are required" },
          { status: 400 }
        );
      }
      if (zipBase64.length > 7_000_000) {
        return NextResponse.json(
          { error: "ZIP archive exceeds 5 MB limit" },
          { status: 413 }
        );
      }
      if (!isSafeEntry(entryFile)) {
        return NextResponse.json(
          { error: "Invalid entry file path" },
          { status: 400 }
        );
      }

      const botId = makeRunnerId(botToken);
      const effectiveBaseUrl = resolveRunnerBaseUrl(envVars.BASE_URL || "", botId);
      const isWebhookZip = Boolean(envVars.WEBHOOK_SECRET);
      if (!isWebhookZip) {
        await deleteWebhook(botToken, false).catch(() => null);
      }

      const runnerEnv: Record<string, string> = {
        ...envVars,
        PORT: "8000",
        BASE_URL: effectiveBaseUrl,
      };
      const args: unknown[] = [
        botId,
        zipBase64,
        botToken,
        entryFile,
        JSON.stringify(runnerEnv),
      ];
      const result = await callGradioApi("deploy_zip", args);

      if (result.startsWith("ERROR:")) {
        return NextResponse.json({ error: result }, { status: 400 });
      }

      if (isWebhookZip) {
        await setWebhook(
          botToken,
          `${effectiveBaseUrl}/webhook/telegram`,
          envVars.WEBHOOK_SECRET
        ).catch(() => null);
      }

      return NextResponse.json({ bot_id: botId, result });
    }

    let repoUrl = String(body.repo_url || "").trim();
    let botToken = String(body.bot_token || "").trim();
    let entryFile = String(body.entry_file || "bot.py").trim() || "bot.py";
    let envVars = sanitizeEnvVars(body.env_vars);
    let savedBranch = "main";
    let publicBaseUrl = String(
      body.public_base_url || body.runner_target || ""
    ).trim();
    let sourceType: "github" | "zip" =
      body.source_type === "zip" ? "zip" : "github";

    const ghSession = readGhSession(req);
    let savedGhToken: string | undefined;
    let savedGhWebhookSecret: string | undefined;

    if (body.supabase_bot_id) {
      const supabase = getSupabaseAdmin();
      const [{ data: bot }, { data: metaRow }] = await Promise.all([
        supabase
          .from("bots")
          .select("bot_token")
          .eq("id", body.supabase_bot_id)
          .eq("user_id", user.id)
          .maybeSingle<{ bot_token: string }>(),
        supabase
          .from("bot_state")
          .select("state_value")
          .eq("bot_id", body.supabase_bot_id)
          .eq("telegram_user_id", 0)
          .eq("state_key", "runner_meta")
          .maybeSingle<{
            state_value: {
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
            };
          }>(),
      ]);

      if (!bot) {
        return NextResponse.json({ error: "Bot not found" }, { status: 404 });
      }
      if (!botToken) botToken = bot.bot_token;

      const prevMeta = metaRow?.state_value || {};
      if (prevMeta.source_type) sourceType = prevMeta.source_type;
      if (!repoUrl && prevMeta.repo_url) repoUrl = prevMeta.repo_url;
      if (prevMeta.branch) savedBranch = prevMeta.branch;
      if (!body.entry_file && prevMeta.entry_file) entryFile = prevMeta.entry_file;
      savedGhToken = ghSession?.token || prevMeta.gh_token;
      savedGhWebhookSecret =
        prevMeta.gh_webhook_secret || crypto.randomBytes(24).toString("hex");

      // Preserve previously saved env vars unless caller explicitly passes replace_env: true
      const prevEnv = prevMeta.env_vars || {};
      const replaceEnv = body.replace_env === true;
      const mergedEnv: Record<string, string> = replaceEnv ? {} : { ...prevEnv };
      for (const [k, v] of Object.entries(envVars)) {
        mergedEnv[k] = v === "••••••••" && prevEnv[k] !== undefined ? prevEnv[k] : v;
      }
      envVars = mergedEnv;

      const envBaseUrl = (envVars.BASE_URL || "").trim().replace(/\/$/, "");
      if (!publicBaseUrl && envBaseUrl.startsWith("http")) {
        publicBaseUrl = envBaseUrl;
      } else if (!publicBaseUrl) {
        publicBaseUrl =
          prevMeta.public_base_url || prevMeta.runner_target || "";
      }

      const secretKeys = Array.isArray(body.secret_keys)
        ? body.secret_keys.map((k: unknown) => String(k).trim()).filter(Boolean)
        : prevMeta.secret_keys;

      await supabase
        .from("bot_state")
        .upsert(
          {
            bot_id: body.supabase_bot_id,
            telegram_user_id: 0,
            state_key: "runner_meta",
            state_value: {
              source_type: sourceType,
              repo_url: repoUrl,
              branch: savedBranch,
              entry_file: entryFile,
              public_base_url: publicBaseUrl || undefined,
              env_vars: envVars,
              secret_keys: secretKeys,
              gh_token: savedGhToken || undefined,
              gh_webhook_secret: savedGhWebhookSecret,
            },
          },
          { onConflict: "bot_id,telegram_user_id,state_key" }
        )
        .then(() => null);

      // Best-effort auto-register GitHub push webhook for both public & private repos
      if (sourceType === "github" && repoUrl && savedGhToken) {
        const origin = req.nextUrl.origin;
        const hookUrl = `${origin}/api/bots/${body.supabase_bot_id}/deploy-config`;
        await ensureGitHubPushWebhook({
          repoUrl,
          ghToken: savedGhToken,
          callbackUrl: hookUrl,
          secret: savedGhWebhookSecret,
        }).catch(() => null);
      }

      // If no repo_url is present: only allow saved_only for .zip bots; GitHub bots require repo_url to restart
      if (!repoUrl) {
        if (sourceType === "zip") {
          return NextResponse.json({
            bot_id: makeRunnerId(botToken),
            result: "Saved & restarted",
            saved_only: true,
          });
        }
        return NextResponse.json(
          {
            error:
              "GitHub Repo URL is missing on this bot. Enter the repo URL below to deploy & restart.",
          },
          { status: 400 }
        );
      }
    }

    if (!repoUrl || !botToken) {
      return NextResponse.json(
        { error: "repo_url and bot_token are required" },
        { status: 400 }
      );
    }
    if (!isSafeEntry(entryFile)) {
      return NextResponse.json(
        { error: "Invalid entry file path" },
        { status: 400 }
      );
    }

    const isWebhookRunner = Boolean(envVars.WEBHOOK_SECRET);
    if (!isWebhookRunner) {
      await deleteWebhook(botToken, false).catch(() => null);
    }

    let { botId, effectiveBaseUrl, result } = await deployGitHubRepoToRunner({
      botToken,
      repoUrl,
      entryFile,
      envVars,
      publicBaseUrl,
      ghToken: savedGhToken || ghSession?.token || null,
    });

    if (ghSession?.token) {
      result = result.replaceAll(ghSession.token, "***");
    }

    if (result.startsWith("ERROR:")) {
      return NextResponse.json({ error: result }, { status: 400 });
    }

    if (isWebhookRunner) {
      await setWebhook(
        botToken,
        `${effectiveBaseUrl}/webhook/telegram`,
        envVars.WEBHOOK_SECRET
      ).catch(() => null);
    }

    return NextResponse.json({ bot_id: botId, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
