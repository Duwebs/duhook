import { getSupabaseAdmin } from "./supabase";

const GUERRILLA_API = "https://api.guerrillamail.com/ajax.php";
const HEADERS = {
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; DuhookBot/1.0)",
};

export interface TempMailSession {
  email: string;
  password: string;
  token: string; // sid_token for Guerrilla Mail
}

export interface TempMailMessageSummary {
  id: string;
  from?: { address?: string; name?: string };
  subject?: string;
  intro?: string;
  createdAt?: string;
}

export interface TempMailMessageDetail extends TempMailMessageSummary {
  text?: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function getSavedTempMail(
  botId: string,
  userId: number
): Promise<TempMailSession | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("bot_state")
    .select("state_value")
    .eq("bot_id", botId)
    .eq("telegram_user_id", userId)
    .eq("state_key", "tempmail")
    .maybeSingle();

  const val = data?.state_value as Partial<TempMailSession> | undefined;
  if (val?.email && val?.token) {
    return {
      email: val.email,
      password: val.password ?? "",
      token: val.token,
    };
  }
  return null;
}

export async function createTempMail(
  botId: string,
  userId: number
): Promise<TempMailSession> {
  const res = await fetch(`${GUERRILLA_API}?f=get_email_address`, {
    headers: HEADERS,
  });

  if (!res.ok) {
    throw new Error(`GuerrillaMail get_email_address failed (HTTP ${res.status})`);
  }

  const data = (await res.json()) as {
    email_addr?: string;
    sid_token?: string;
  };

  if (!data.email_addr || !data.sid_token) {
    throw new Error("Failed to generate temporary email address.");
  }

  const session: TempMailSession = {
    email: data.email_addr,
    password: "",
    token: data.sid_token,
  };

  const supabase = getSupabaseAdmin();
  await supabase.from("bot_state").upsert(
    {
      bot_id: botId,
      telegram_user_id: userId,
      state_key: "tempmail",
      state_value: session,
    },
    { onConflict: "bot_id,telegram_user_id,state_key" }
  );

  return session;
}

export async function fetchInbox(
  token: string
): Promise<TempMailMessageSummary[]> {
  const res = await fetch(
    `${GUERRILLA_API}?f=get_email_list&offset=0&sid_token=${encodeURIComponent(
      token
    )}`,
    { headers: HEADERS }
  );

  if (!res.ok) {
    throw new Error(`GuerrillaMail get_email_list failed (HTTP ${res.status})`);
  }

  const data = (await res.json()) as {
    list?: Array<{
      mail_id: string | number;
      mail_from: string;
      mail_subject: string;
      mail_excerpt?: string;
      mail_date?: string;
    }>;
  };

  return (data.list ?? []).map((m) => ({
    id: String(m.mail_id),
    from: { address: m.mail_from },
    subject: m.mail_subject,
    intro: m.mail_excerpt,
    createdAt: m.mail_date,
  }));
}

export async function fetchMessageDetail(
  token: string,
  messageId: string
): Promise<TempMailMessageDetail> {
  const res = await fetch(
    `${GUERRILLA_API}?f=fetch_email&email_id=${encodeURIComponent(
      messageId
    )}&sid_token=${encodeURIComponent(token)}`,
    { headers: HEADERS }
  );

  if (!res.ok) {
    throw new Error(`GuerrillaMail fetch_email failed (HTTP ${res.status})`);
  }

  const msg = (await res.json()) as {
    mail_id: string | number;
    mail_from: string;
    mail_subject: string;
    mail_date?: string;
    mail_body?: string;
  };

  return {
    id: String(msg.mail_id ?? messageId),
    from: { address: msg.mail_from },
    subject: msg.mail_subject,
    createdAt: msg.mail_date,
    text: msg.mail_body ? stripHtml(msg.mail_body) : "(Empty body)",
  };
}
