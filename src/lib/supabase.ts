import { createClient, SupabaseClient } from "@supabase/supabase-js";

export type BotStatus = "ACTIVE" | "PAUSED" | "ERROR";

export interface BotRecord {
  id: string;
  name: string;
  bot_token: string;
  webhook_secret: string;
  target_handler: string;
  status: BotStatus;
  last_ping_at: string | null;
  last_error: string | null;
  git_branch?: string | null;
  auto_deploy?: boolean;
  deployments_paused?: boolean;
  created_at: string;
  updated_at: string;
  updates_today?: number;
}

export interface WebhookLogRecord {
  id: string;
  bot_id: string;
  update_id: number | null;
  update_type: string;
  telegram_user_id: number | null;
  status_code: number;
  execution_ms: number;
  payload_summary: string | null;
  error_trace: string | null;
  created_at: string;
}

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Returns a server-side Supabase client using the Service Role Key.
 * Safe for Vercel Serverless Functions (disables session persistence).
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (cachedAdminClient) return cachedAdminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables."
    );
  }

  cachedAdminClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedAdminClient;
}
