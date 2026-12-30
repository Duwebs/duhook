import { getSupabaseAdmin, BotRecord } from "./supabase";
import {
  TelegramUpdate,
  TelegramUser,
  sendMessage,
  answerCallbackQuery,
} from "./telegram";

/**
 * Upserts the Telegram user into Supabase `bot_users` (no local state).
 */
async function upsertBotUser(botId: string, user?: TelegramUser) {
  if (!user) return;
  const supabase = getSupabaseAdmin();
  await supabase.from("bot_users").upsert(
    {
      bot_id: botId,
      telegram_user_id: user.id,
      username: user.username ?? null,
      first_name: user.first_name ?? null,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "bot_id,telegram_user_id" }
  );
}

/**
 * Increments a per-user counter in Supabase `bot_state` to demonstrate
 * persistent serverless state across cold starts.
 */
async function incrementUserMessageCount(
  botId: string,
  telegramUserId: number
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("bot_state")
    .select("state_value")
    .eq("bot_id", botId)
    .eq("telegram_user_id", telegramUserId)
    .eq("state_key", "stats")
    .maybeSingle();

  const currentCount =
    typeof data?.state_value?.messages === "number"
      ? data.state_value.messages
      : 0;
  const nextCount = currentCount + 1;

  await supabase.from("bot_state").upsert(
    {
      bot_id: botId,
      telegram_user_id: telegramUserId,
      state_key: "stats",
      state_value: { messages: nextCount },
    },
    { onConflict: "bot_id,telegram_user_id,state_key" }
  );

  return nextCount;
}

/**
 * Routes incoming Telegram updates to modular command/callback handlers.
 */
export async function handleTelegramUpdate(
  bot: BotRecord,
  update: TelegramUpdate
): Promise<{ updateType: string; userId: number | null; summary: string }> {
  // 1. Handle Callback Queries
  if (update.callback_query) {
    const cq = update.callback_query;
    await upsertBotUser(bot.id, cq.from);
    await answerCallbackQuery(
      bot.bot_token,
      cq.id,
      `Action received: ${cq.data ?? "ok"}`
    );

    if (cq.message) {
      await sendMessage(
        bot.bot_token,
        cq.message.chat.id,
        `Callback processed: \`${cq.data ?? "none"}\``,
        { parse_mode: "Markdown" }
      );
    }

    return {
      updateType: "callback_query",
      userId: cq.from.id,
      summary: `callback:${cq.data ?? ""}`,
    };
  }

  // 2. Handle Text Messages / Commands
  const msg = update.message ?? update.edited_message;
  if (msg) {
    const userId = msg.from?.id ?? null;
    await upsertBotUser(bot.id, msg.from);
    const text = (msg.text ?? "").trim();
    const command = text.split(" ")[0].toLowerCase();

    if (command === "/start") {
      await sendMessage(
        bot.bot_token,
        msg.chat.id,
        `Welcome to *${bot.name}*.\n\nRunning on Zero-Cost Serverless Webhook (\`${bot.target_handler}\` handler). Send /help for commands.`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [{ text: "Check Status", callback_data: "status_ping" }],
            ],
          },
        }
      );
    } else if (command === "/help") {
      await sendMessage(
        bot.bot_token,
        msg.chat.id,
        `Available commands:\n/start - Initialize session\n/status - Serverless runtime status\n/ping - Latency check`,
        { parse_mode: "Markdown" }
      );
    } else if (command === "/status" || command === "/ping") {
      const count = userId
        ? await incrementUserMessageCount(bot.id, userId)
        : 0;
      await sendMessage(
        bot.bot_token,
        msg.chat.id,
        `Status: *ACTIVE*\nHandler: \`${bot.target_handler}\`\nPersisted interactions: ${count}`,
        { parse_mode: "Markdown" }
      );
    } else if (text.length > 0) {
      if (userId) await incrementUserMessageCount(bot.id, userId);
      await sendMessage(
        bot.bot_token,
        msg.chat.id,
        `[${bot.name}] Received: ${text}`
      );
    }

    return {
      updateType: "message",
      userId,
      summary: text.slice(0, 80) || "[non-text message]",
    };
  }

  return {
    updateType: "unknown",
    userId: null,
    summary: "Unhandled update type",
  };
}
