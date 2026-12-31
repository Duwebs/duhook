import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, BotRecord } from "@/lib/supabase";
import { verifySecretToken, TelegramUpdate } from "@/lib/telegram";
import { handleTelegramUpdate } from "@/lib/bot-handlers";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ botId: string }> }
) {
  const startTime = Date.now();
  const { botId } = await context.params;
  const supabase = getSupabaseAdmin();

  let update: TelegramUpdate | null = null;
  let updateType = "unknown";
  let userId: number | null = null;
  let summary = "";

  try {
    // 1. Fetch bot configuration & optional runner_meta from Supabase
    const [{ data: bot, error: botError }, { data: metaRow }] =
      await Promise.all([
        supabase
          .from("bots")
          .select("*")
          .eq("id", botId)
          .maybeSingle<BotRecord>(),
        supabase
          .from("bot_state")
          .select("state_value")
          .eq("bot_id", botId)
          .eq("telegram_user_id", 0)
          .eq("state_key", "runner_meta")
          .maybeSingle<{
            state_value: {
              runner_target?: string;
              public_base_url?: string;
            };
          }>(),
      ]);

    if (botError || !bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const incomingSecret = request.headers.get(
      "x-telegram-bot-api-secret-token"
    );

    // 1b. Proxy directly to runner target if configured (e.g. Cloudflare Tunnel / Caddy)
    const runnerTarget = (
      metaRow?.state_value?.runner_target ||
      metaRow?.state_value?.public_base_url ||
      ""
    )
      .trim()
      .replace(/\/$/, "");

    if (runnerTarget.startsWith("http")) {
      const rawBody = await request.text();
      const forwardHeaders: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (incomingSecret) {
        forwardHeaders["X-Telegram-Bot-Api-Secret-Token"] = incomingSecret;
      }

      const proxyRes = await fetch(`${runnerTarget}/webhook/telegram`, {
        method: "POST",
        headers: forwardHeaders,
        body: rawBody,
      });
      const proxyBody = await proxyRes.text();

      await supabase
        .from("webhook_logs")
        .insert({
          bot_id: bot.id,
          update_type: "runner_proxy",
          status_code: proxyRes.status,
          execution_ms: Date.now() - startTime,
          payload_summary: `Proxied to ${runnerTarget}/webhook/telegram`,
        })
        .then(() => null);

      return new NextResponse(proxyBody, {
        status: proxyRes.status,
        headers: {
          "Content-Type":
            proxyRes.headers.get("content-type") || "application/json",
        },
      });
    }

    // 2. Strictly validate X-Telegram-Bot-Api-Secret-Token
    if (!verifySecretToken(incomingSecret, bot.webhook_secret)) {
      await supabase.from("webhook_logs").insert({
        bot_id: bot.id,
        update_type: "auth_failed",
        status_code: 401,
        execution_ms: Date.now() - startTime,
        payload_summary: "Invalid or missing X-Telegram-Bot-Api-Secret-Token",
      });

      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 3. Parse incoming Telegram Update JSON safely
    update = (await request.json()) as TelegramUpdate;

    // 4. Route to modular handlers
    const result = await handleTelegramUpdate(bot, update);
    updateType = result.updateType;
    userId = result.userId;
    summary = result.summary;

    const executionMs = Date.now() - startTime;

    // 5. Log success & update last_ping_at
    await Promise.all([
      supabase.from("webhook_logs").insert({
        bot_id: bot.id,
        update_id: update.update_id ?? null,
        update_type: updateType,
        telegram_user_id: userId,
        status_code: 200,
        execution_ms: executionMs,
        payload_summary: summary,
      }),
      supabase
        .from("bots")
        .update({
          last_ping_at: new Date().toISOString(),
          status: "ACTIVE",
          last_error: null,
        })
        .eq("id", bot.id),
    ]);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    const executionMs = Date.now() - startTime;

    // Log internal error to Supabase, but still return 200 OK to Telegram
    // to prevent infinite retry loops.
    try {
      await Promise.all([
        supabase.from("webhook_logs").insert({
          bot_id: botId,
          update_id: update?.update_id ?? null,
          update_type: updateType,
          telegram_user_id: userId,
          status_code: 500,
          execution_ms: executionMs,
          payload_summary: summary || "Handler exception",
          error_trace: errorMessage,
        }),
        supabase
          .from("bots")
          .update({
            status: "ERROR",
            last_error: errorMessage,
          })
          .eq("id", botId),
      ]);
    } catch {
      // Ignore secondary logging failure
    }

    return NextResponse.json(
      { ok: true, handled_error: true },
      { status: 200 }
    );
  }
}
