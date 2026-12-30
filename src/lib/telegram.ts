import crypto from "crypto";

const TELEGRAM_API_BASE = "https://api.telegram.org";

export interface TelegramApiResponse<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

export interface WebhookInfo {
  url: string;
  has_custom_certificate: boolean;
  pending_update_count: number;
  ip_address?: string;
  last_error_date?: number;
  last_error_message?: string;
  last_synchronization_error_date?: number;
  max_connections?: number;
  allowed_updates?: string[];
}

export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: string;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

/**
 * Constant-time comparison of the X-Telegram-Bot-Api-Secret-Token header
 * against the stored webhook secret to prevent timing attacks.
 */
export function verifySecretToken(
  incomingHeader: string | null,
  expectedSecret: string
): boolean {
  if (!incomingHeader || !expectedSecret) return false;
  const a = Buffer.from(incomingHeader, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function callTelegramApi<T>(
  botToken: string,
  method: string,
  payload?: Record<string, unknown>
): Promise<TelegramApiResponse<T>> {
  const url = `${TELEGRAM_API_BASE}/bot${botToken}/${method}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });

  const data = (await res.json()) as TelegramApiResponse<T>;
  return data;
}

export async function setWebhook(
  botToken: string,
  webhookUrl: string,
  secretToken: string
): Promise<TelegramApiResponse<boolean>> {
  return callTelegramApi<boolean>(botToken, "setWebhook", {
    url: webhookUrl,
    secret_token: secretToken,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  });
}

export async function getWebhookInfo(
  botToken: string
): Promise<TelegramApiResponse<WebhookInfo>> {
  return callTelegramApi<WebhookInfo>(botToken, "getWebhookInfo");
}

export async function deleteWebhook(
  botToken: string,
  dropPendingUpdates = false
): Promise<TelegramApiResponse<boolean>> {
  return callTelegramApi<boolean>(botToken, "deleteWebhook", {
    drop_pending_updates: dropPendingUpdates,
  });
}

export async function sendMessage(
  botToken: string,
  chatId: number,
  text: string,
  options?: {
    parse_mode?: "Markdown" | "HTML";
    reply_markup?: Record<string, unknown>;
  }
): Promise<TelegramApiResponse<TelegramMessage>> {
  return callTelegramApi<TelegramMessage>(botToken, "sendMessage", {
    chat_id: chatId,
    text,
    ...options,
  });
}

export async function answerCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text?: string
): Promise<TelegramApiResponse<boolean>> {
  return callTelegramApi<boolean>(botToken, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
  });
}
