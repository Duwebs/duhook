import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { deleteWebhook } from "@/lib/telegram";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getAuthenticatedUser } from "@/lib/auth";
import { readGhSession } from "@/lib/gh-cookie";

export const maxDuration = 60;

const RUNNER_URL = (
  process.env.RUNNER_URL || "https://duwebs-duhook-runner.hf.space"
).replace(/\/$/, "");

function makeRunnerId(token: string): string {
  return crypto
    .createHash("sha256")
    .update(`runner::${token.trim()}`)
    .digest("hex")
    .slice(0, 12);
}

async function callGradioApi(fnName: string, data: unknown[]): Promise<string> {
  const postRes = await fetch(`${RUNNER_URL}/gradio_api/call/${fnName}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data }),
  });

  if (!postRes.ok) {
    throw new Error(`Runner error: ${await postRes.text()}`);
  }

  const { event_id } = (await postRes.json()) as { event_id?: string };
  if (!event_id) {
    throw new Error("Runner did not return event_id");
  }

  const getRes = await fetch(
    `${RUNNER_URL}/gradio_api/call/${fnName}/${event_id}`
  );
  if (!getRes.ok) {
    throw new Error(`Runner stream error: ${await getRes.text()}`);
  }

  const text = await getRes.text();
  let resultText = "";
  for (const line of text.split("\n")) {
    if (line.startsWith("data: ")) {
      try {
        const parsed = JSON.parse(line.slice(6).trim());
        if (Array.isArray(parsed) && parsed.length > 0) {
          resultText = String(parsed[0]);
        }
      } catch {
        // ignore non-JSON lines
      }
    }
  }
  return resultText || text;
}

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

      await deleteWebhook(botToken, false).catch(() => null);
      const botId = makeRunnerId(botToken);
      const args: unknown[] = [botId, zipBase64, botToken, entryFile];
      if (Object.keys(envVars).length > 0) {
        args.push(JSON.stringify(envVars));
      }
      const result = await callGradioApi("deploy_zip", args);

      if (result.startsWith("ERROR:")) {
        return NextResponse.json({ error: result }, { status: 400 });
      }

      return NextResponse.json({ bot_id: botId, result });
    }

    let repoUrl = String(body.repo_url || "").trim();
    let botToken = String(body.bot_token || "").trim();
    const entryFile = String(body.entry_file || "bot.py").trim() || "bot.py";
    const envVars = sanitizeEnvVars(body.env_vars);

    if (body.supabase_bot_id && !botToken) {
      const { data: bot } = await getSupabaseAdmin()
        .from("bots")
        .select("bot_token")
        .eq("id", body.supabase_bot_id)
        .eq("user_id", user.id)
        .maybeSingle<{ bot_token: string }>();
      if (!bot) {
        return NextResponse.json({ error: "Bot not found" }, { status: 404 });
      }
      botToken = bot.bot_token;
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

    const ghSession = readGhSession(req);
    let cloneUrl = repoUrl;
    const ghMatch = repoUrl.match(
      /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/
    );
    if (ghSession?.token && ghMatch) {
      cloneUrl = `https://x-access-token:${ghSession.token}@github.com/${ghMatch[1]}.git`;
    }

    await deleteWebhook(botToken, false).catch(() => null);
    const botId = makeRunnerId(botToken);
    const args: unknown[] = [botId, cloneUrl, botToken, entryFile];
    if (Object.keys(envVars).length > 0) {
      args.push(JSON.stringify(envVars));
    }
    let result = await callGradioApi("deploy", args);

    if (ghSession?.token) {
      result = result.replaceAll(ghSession.token, "***");
    }

    if (result.startsWith("ERROR:")) {
      return NextResponse.json({ error: result }, { status: 400 });
    }

    return NextResponse.json({ bot_id: botId, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
