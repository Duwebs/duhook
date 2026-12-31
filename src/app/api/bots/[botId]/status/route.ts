import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, BotRecord } from "@/lib/supabase";
import { setWebhook, getWebhookInfo, deleteWebhook } from "@/lib/telegram";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ botId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { botId } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: bot, error } = await supabase
      .from("bots")
      .select("*")
      .eq("id", botId)
      .eq("user_id", user.id)
      .maybeSingle<BotRecord>();

    if (error || !bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const info = await getWebhookInfo(bot.bot_token);
    return NextResponse.json({ telegram: info });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to check status" },
      { status: 500 }
    );
  }
}

export async function POST(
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
    const action = body.action as "set_webhook" | "delete_webhook";

    const supabase = getSupabaseAdmin();
    const { data: bot, error } = await supabase
      .from("bots")
      .select("*")
      .eq("id", botId)
      .eq("user_id", user.id)
      .maybeSingle<BotRecord>();

    if (error || !bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    if (action === "set_webhook") {
      if (bot.target_handler === "github_runner") {
        const { data: metaRow } = await supabase
          .from("bot_state")
          .select("state_value")
          .eq("bot_id", bot.id)
          .eq("telegram_user_id", 0)
          .eq("state_key", "runner_meta")
          .maybeSingle<{
            state_value: {
              public_base_url?: string;
              runner_target?: string;
              env_vars?: Record<string, string>;
            };
          }>();

        const runnerBase = (
          metaRow?.state_value?.public_base_url ||
          metaRow?.state_value?.runner_target ||
          metaRow?.state_value?.env_vars?.BASE_URL ||
          ""
        )
          .trim()
          .replace(/\/$/, "");

        if (!runnerBase.startsWith("http")) {
          return NextResponse.json(
            {
              error:
                "Custom Runner bots run 24/7 via runner polling and do not need Set Webhook.",
            },
            { status: 400 }
          );
        }

        const runnerWebhookUrl = `${runnerBase}/webhook/telegram`;
        const runnerSecret =
          metaRow?.state_value?.env_vars?.WEBHOOK_SECRET || bot.webhook_secret;
        const tgRes = await setWebhook(
          bot.bot_token,
          runnerWebhookUrl,
          runnerSecret
        );

        if (!tgRes.ok) {
          await supabase
            .from("bots")
            .update({ status: "ERROR", last_error: tgRes.description ?? "Failed" })
            .eq("id", bot.id);
          return NextResponse.json(
            { error: tgRes.description ?? "Telegram setWebhook failed" },
            { status: 400 }
          );
        }

        await supabase
          .from("bots")
          .update({ status: "ACTIVE", last_error: null })
          .eq("id", bot.id);

        return NextResponse.json({
          ok: true,
          webhookUrl: runnerWebhookUrl,
          telegram: tgRes,
        });
      }

      const baseUrl =
        process.env.BOT_WEBHOOK_BASE_URL ||
        "https://duhook.vercel.app";

      if (!baseUrl) {
        return NextResponse.json(
          { error: "BOT_WEBHOOK_BASE_URL is not configured" },
          { status: 400 }
        );
      }

      const webhookUrl = `${baseUrl.replace(/\/$/, "")}/api/webhook/${bot.id}`;
      const tgRes = await setWebhook(
        bot.bot_token,
        webhookUrl,
        bot.webhook_secret
      );

      if (!tgRes.ok) {
        await supabase
          .from("bots")
          .update({ status: "ERROR", last_error: tgRes.description ?? "Failed" })
          .eq("id", bot.id);
        return NextResponse.json(
          { error: tgRes.description ?? "Telegram setWebhook failed" },
          { status: 400 }
        );
      }

      await supabase
        .from("bots")
        .update({ status: "ACTIVE", last_error: null })
        .eq("id", bot.id);

      return NextResponse.json({ ok: true, webhookUrl, telegram: tgRes });
    }

    if (action === "delete_webhook") {
      const tgRes = await deleteWebhook(bot.bot_token, false);
      if (!tgRes.ok) {
        return NextResponse.json(
          { error: tgRes.description ?? "Telegram deleteWebhook failed" },
          { status: 400 }
        );
      }

      await supabase
        .from("bots")
        .update({ status: "PAUSED" })
        .eq("id", bot.id);

      return NextResponse.json({ ok: true, telegram: tgRes });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ botId: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { botId } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: bot } = await supabase
      .from("bots")
      .select("id, bot_token")
      .eq("id", botId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; bot_token: string }>();

    if (!bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    await deleteWebhook(bot.bot_token, false).catch(() => null);

    const { error } = await supabase
      .from("bots")
      .delete()
      .eq("id", botId)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 500 }
    );
  }
}
