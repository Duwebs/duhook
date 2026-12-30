import { getSupabaseAdmin, BotRecord } from "./supabase";
import {
  TelegramUpdate,
  TelegramUser,
  sendMessage,
  answerCallbackQuery,
} from "./telegram";
import {
  createTempMail,
  fetchInbox,
  fetchMessageDetail,
  getSavedTempMail,
} from "./tempmail";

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
  if (bot.target_handler === "tempmail") {
    return handleTempMailUpdate(bot, update);
  }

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

async function sendTempMailMenu(bot: BotRecord, chatId: number) {
  await sendMessage(
    bot.bot_token,
    chatId,
    `📧 *TempMailBot*\n\nGenerate a disposable email address or check your inbox:`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [{ text: "⚡ Generate Email (/gen)", callback_data: "gen_email" }],
          [{ text: "📥 Check Inbox", callback_data: "refresh_inbox" }],
        ],
      },
    }
  );
}

async function sendTempMailInbox(
  bot: BotRecord,
  chatId: number,
  userId: number
) {
  const session = await getSavedTempMail(bot.id, userId);
  if (!session) {
    await sendMessage(
      bot.bot_token,
      chatId,
      "No active email found. Tap /gen to generate one.",
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "⚡ Generate Email", callback_data: "gen_email" }],
          ],
        },
      }
    );
    return;
  }

  const messages = await fetchInbox(session.token);
  if (messages.length === 0) {
    await sendMessage(
      bot.bot_token,
      chatId,
      `📭 *Inbox Empty*\n\nEmail: \`${session.email}\``,
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🔄 Refresh", callback_data: "refresh_inbox" },
              { text: "🏠 Main Menu", callback_data: "main_menu" },
            ],
          ],
        },
      }
    );
    return;
  }

  const topMessages = messages.slice(0, 5);
  const lines = topMessages.map(
    (m, idx) =>
      `${idx + 1}. *From:* ${m.from?.address ?? "unknown"}\n   *Subject:* ${
        m.subject || "(No Subject)"
      }`
  );

  const readButtons = topMessages.map((m) => [
    {
      text: `📖 Read: ${(m.subject || "Message").slice(0, 28)}`,
      callback_data: `read_msg:${m.id}`,
    },
  ]);

  await sendMessage(
    bot.bot_token,
    chatId,
    `📥 *Inbox Messages* (\`${session.email}\`):\n\n${lines.join("\n\n")}`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          ...readButtons,
          [
            { text: "🔄 Refresh", callback_data: "refresh_inbox" },
            { text: "🏠 Main Menu", callback_data: "main_menu" },
          ],
        ],
      },
    }
  );
}

async function handleTempMailUpdate(
  bot: BotRecord,
  update: TelegramUpdate
): Promise<{ updateType: string; userId: number | null; summary: string }> {
  if (update.callback_query) {
    const cq = update.callback_query;
    const userId = cq.from.id;
    const chatId = cq.message?.chat.id;
    await upsertBotUser(bot.id, cq.from);
    await answerCallbackQuery(bot.bot_token, cq.id);

    if (!chatId) {
      return {
        updateType: "callback_query",
        userId,
        summary: `callback:${cq.data ?? ""}`,
      };
    }

    const action = cq.data ?? "";
    if (action === "main_menu") {
      await sendTempMailMenu(bot, chatId);
    } else if (action === "gen_email") {
      const session = await createTempMail(bot.id, userId);
      await sendMessage(
        bot.bot_token,
        chatId,
        `✅ *New Temporary Email:*\n\`${session.email}\`\n\nTap Refresh to check incoming messages.`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "🔄 Refresh", callback_data: "refresh_inbox" },
                { text: "🏠 Main Menu", callback_data: "main_menu" },
              ],
            ],
          },
        }
      );
    } else if (action === "refresh_inbox") {
      await sendTempMailInbox(bot, chatId, userId);
    } else if (action.startsWith("read_msg:")) {
      const msgId = action.replace("read_msg:", "");
      const session = await getSavedTempMail(bot.id, userId);
      if (!session) {
        await sendMessage(
          bot.bot_token,
          chatId,
          "Session expired. Send /gen to create a new email."
        );
      } else {
        const detail = await fetchMessageDetail(session.token, msgId);
        const body = (detail.text || detail.intro || "(Empty body)").slice(
          0,
          3500
        );
        await sendMessage(
          bot.bot_token,
          chatId,
          `📧 *From:* ${detail.from?.address ?? "unknown"}\n*Subject:* ${
            detail.subject || "(No Subject)"
          }\n\n${body}`,
          {
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [
                  { text: "🔄 Refresh", callback_data: "refresh_inbox" },
                  { text: "🏠 Main Menu", callback_data: "main_menu" },
                ],
              ],
            },
          }
        );
      }
    }

    return {
      updateType: "callback_query",
      userId,
      summary: `tempmail:${action}`,
    };
  }

  const msg = update.message ?? update.edited_message;
  if (msg) {
    const userId = msg.from?.id ?? msg.chat.id;
    await upsertBotUser(bot.id, msg.from);
    const text = (msg.text ?? "").trim();
    const command = text.split(" ")[0].toLowerCase();

    if (command === "/start" || command === "/help") {
      await sendTempMailMenu(bot, msg.chat.id);
    } else if (command === "/gen") {
      const session = await createTempMail(bot.id, userId);
      await sendMessage(
        bot.bot_token,
        msg.chat.id,
        `✅ *New Temporary Email:*\n\`${session.email}\`\n\nTap Refresh to check incoming messages.`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "🔄 Refresh", callback_data: "refresh_inbox" },
                { text: "🏠 Main Menu", callback_data: "main_menu" },
              ],
            ],
          },
        }
      );
    } else if (command === "/inbox") {
      await sendTempMailInbox(bot, msg.chat.id, userId);
    } else {
      await sendTempMailMenu(bot, msg.chat.id);
    }

    return {
      updateType: "message",
      userId,
      summary: text.slice(0, 80) || "[tempmail]",
    };
  }

  return {
    updateType: "unknown",
    userId: null,
    summary: "Unhandled update type",
  };
}
