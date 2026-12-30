import { getSupabaseAdmin } from "./supabase";

const MAIL_TM_API = "https://api.mail.tm";

export interface TempMailSession {
  email: string;
  password: string;
  token: string;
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

function randomString(len: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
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
  if (val?.email && val?.token && val?.password) {
    return val as TempMailSession;
  }
  return null;
}

export async function createTempMail(
  botId: string,
  userId: number
): Promise<TempMailSession> {
  // 1. Get available domain
  const domRes = await fetch(`${MAIL_TM_API}/domains`);
  const domJson = await domRes.json();
  const domains = domJson["hydra:member"] as Array<{ domain: string }> | undefined;
  const domain = domains?.[0]?.domain;
  if (!domain) {
    throw new Error("No TempMail domains available right now.");
  }

  const email = `${randomString(10)}@${domain}`;
  const password = randomString(14);

  // 2. Create account
  const accRes = await fetch(`${MAIL_TM_API}/accounts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: email, password }),
  });
  if (!accRes.ok) {
    const errText = await accRes.text();
    throw new Error(`Account creation failed: ${errText}`);
  }

  // 3. Get JWT token
  const tokRes = await fetch(`${MAIL_TM_API}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: email, password }),
  });
  const tokJson = await tokRes.json();
  if (!tokRes.ok || !tokJson.token) {
    throw new Error("Failed to authenticate TempMail session.");
  }

  const session: TempMailSession = {
    email,
    password,
    token: tokJson.token,
  };

  // 4. Persist in Supabase bot_state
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
  const res = await fetch(`${MAIL_TM_API}/messages`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Inbox fetch failed (${res.status})`);
  }
  const json = await res.json();
  return (json["hydra:member"] as TempMailMessageSummary[]) ?? [];
}

export async function fetchMessageDetail(
  token: string,
  messageId: string
): Promise<TempMailMessageDetail> {
  const res = await fetch(`${MAIL_TM_API}/messages/${messageId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Message fetch failed (${res.status})`);
  }
  return (await res.json()) as TempMailMessageDetail;
}
