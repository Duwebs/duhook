import { getSupabaseAdmin } from "./supabase";

const ONESECMAIL_API = "https://www.1secmail.com/api/v1/";

export interface TempMailSession {
  email: string;
  password: string;
  token: string; // stores "login|domain" for 1secmail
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
  const res = await fetch(`${ONESECMAIL_API}?action=genRandomMailbox&count=1`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0 (compatible; DuhookBot/1.0)",
    },
  });

  if (!res.ok) {
    throw new Error(`1secmail genRandomMailbox failed (HTTP ${res.status})`);
  }

  const list = (await res.json()) as string[];
  const email = list?.[0];
  if (!email || !email.includes("@")) {
    throw new Error("Failed to generate temporary email address.");
  }

  const [login, domain] = email.split("@");
  const session: TempMailSession = {
    email,
    password: "",
    token: `${login}|${domain}`,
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
  const [login, domain] = token.split("|");
  if (!login || !domain) return [];

  const res = await fetch(
    `${ONESECMAIL_API}?action=getMessages&login=${encodeURIComponent(
      login
    )}&domain=${encodeURIComponent(domain)}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; DuhookBot/1.0)",
      },
    }
  );

  if (!res.ok) {
    throw new Error(`1secmail getMessages failed (HTTP ${res.status})`);
  }

  const rows = (await res.json()) as Array<{
    id: number;
    from: string;
    subject: string;
    date: string;
  }>;

  return (rows ?? []).map((r) => ({
    id: String(r.id),
    from: { address: r.from },
    subject: r.subject,
    createdAt: r.date,
  }));
}

export async function fetchMessageDetail(
  token: string,
  messageId: string
): Promise<TempMailMessageDetail> {
  const [login, domain] = token.split("|");
  if (!login || !domain) {
    throw new Error("Invalid TempMail session.");
  }

  const res = await fetch(
    `${ONESECMAIL_API}?action=readMessage&login=${encodeURIComponent(
      login
    )}&domain=${encodeURIComponent(domain)}&id=${encodeURIComponent(
      messageId
    )}`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; DuhookBot/1.0)",
      },
    }
  );

  if (!res.ok) {
    throw new Error(`1secmail readMessage failed (HTTP ${res.status})`);
  }

  const msg = (await res.json()) as {
    id: number;
    from: string;
    subject: string;
    date: string;
    textBody?: string;
    body?: string;
  };

  return {
    id: String(msg.id),
    from: { address: msg.from },
    subject: msg.subject,
    createdAt: msg.date,
    text: msg.textBody || msg.body || "(Empty body)",
  };
}
