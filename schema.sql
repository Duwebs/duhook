-- ==============================================================================
-- Zero-Cost Serverless Bot Control Plane - Supabase PostgreSQL Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Bots Configuration Table
CREATE TABLE IF NOT EXISTS public.bots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    bot_token TEXT NOT NULL,
    webhook_secret TEXT NOT NULL,
    target_handler TEXT NOT NULL DEFAULT 'default', -- e.g. 'default', 'tempmail', 'arguearena', 'python_webhook'
    status TEXT NOT NULL DEFAULT 'PAUSED' CHECK (status IN ('ACTIVE', 'PAUSED', 'ERROR')),
    last_ping_at TIMESTAMPTZ,
    last_error TEXT,
    git_branch TEXT DEFAULT 'main',
    auto_deploy BOOLEAN NOT NULL DEFAULT TRUE,
    deployments_paused BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Bot Users Table (Persistent user state replacing local SQLite/JSON)
CREATE TABLE IF NOT EXISTS public.bot_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
    telegram_user_id BIGINT NOT NULL,
    username TEXT,
    first_name TEXT,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (bot_id, telegram_user_id)
);

-- 3. Bot State Table (Key-value persistent state per user/chat)
CREATE TABLE IF NOT EXISTS public.bot_state (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
    telegram_user_id BIGINT NOT NULL,
    state_key TEXT NOT NULL,
    state_value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (bot_id, telegram_user_id, state_key)
);

-- 4. Webhook Event Logs Table
CREATE TABLE IF NOT EXISTS public.webhook_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bot_id UUID NOT NULL REFERENCES public.bots(id) ON DELETE CASCADE,
    update_id BIGINT,
    update_type TEXT NOT NULL, -- 'message', 'callback_query', 'inline_query', 'unknown'
    telegram_user_id BIGINT,
    status_code INTEGER NOT NULL,
    execution_ms INTEGER NOT NULL DEFAULT 0,
    payload_summary TEXT,
    error_trace TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast dashboard queries
CREATE INDEX IF NOT EXISTS idx_webhook_logs_bot_created ON public.webhook_logs (bot_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_created ON public.webhook_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bot_users_bot_tg ON public.bot_users (bot_id, telegram_user_id);
CREATE INDEX IF NOT EXISTS idx_bot_state_lookup ON public.bot_state (bot_id, telegram_user_id, state_key);

-- Automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_bots_updated_at ON public.bots;
CREATE TRIGGER trg_bots_updated_at
    BEFORE UPDATE ON public.bots
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_bot_state_updated_at ON public.bot_state;
CREATE TRIGGER trg_bot_state_updated_at
    BEFORE UPDATE ON public.bot_state
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 5. Row Level Security (RLS) scoped to auth.uid()
ALTER TABLE public.bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bot_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own bots" ON public.bots;
CREATE POLICY "Users manage own bots" ON public.bots
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own bot_users" ON public.bot_users;
CREATE POLICY "Users read own bot_users" ON public.bot_users
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.bots
            WHERE public.bots.id = public.bot_users.bot_id
              AND public.bots.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users read own bot_state" ON public.bot_state;
CREATE POLICY "Users read own bot_state" ON public.bot_state
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.bots
            WHERE public.bots.id = public.bot_state.bot_id
              AND public.bots.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users read own webhook_logs" ON public.webhook_logs;
CREATE POLICY "Users read own webhook_logs" ON public.webhook_logs
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.bots
            WHERE public.bots.id = public.webhook_logs.bot_id
              AND public.bots.user_id = auth.uid()
        )
    );
