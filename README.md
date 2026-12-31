# Duhook

A minimal, matte-black **serverless Telegram bot control plane** and lightweight bot runner built with Next.js, Supabase, and Vercel.

**Live:** [https://duhook.vercel.app](https://duhook.vercel.app)

---

## Features

- **GitHub & ZIP Deployment**: Connect your GitHub account (public or private repositories) or upload a `.zip` bundle (up to 5 MB) to run Python Telegram bots 24/7.
- **Serverless Webhook Routing**: Register `@BotFather` tokens, verify incoming updates via `X-Telegram-Bot-Api-Secret-Token` (`crypto.timingSafeEqual`), and inspect delivery latency.
- **Live Logs**: Real-time webhook event logs and live Python runner `stdout`/`stderr` streaming with a 5-second auto-refresh toggle.
- **Security First**:
  - GitHub OAuth tokens are stored strictly in AES-256-GCM encrypted `HttpOnly` cookies (`duhook_gh_token`)—never exposed to client bundles.
  - Row Level Security (RLS) scoped to `auth.uid()` on all Supabase tables.
  - Standard security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).

---

## Tech Stack

- **Frontend / API**: Next.js 15 (App Router), React 19, Tailwind CSS
- **Auth & Database**: Supabase (Email/Password, Google OAuth, GitHub OAuth, PostgreSQL + RLS)
- **Bot Runner**: External Python runner (`duhook-runner`) with automated 30-minute GitHub Actions keep-alive

---

## Environment Variables

Create a `.env.local` file (or configure in Vercel Project Settings):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Optional: Custom Google OAuth (displays duhook.vercel.app on consent screen)
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Optional: Override runner URL & cookie encryption secret
RUNNER_URL=https://duwebs-duhook-runner.hf.space
GH_COOKIE_SECRET=your_random_32_byte_secret
BOT_WEBHOOK_BASE_URL=https://duhook.vercel.app
```

---

## Database Setup

Run [`schema.sql`](./schema.sql) in the **Supabase SQL Editor** to create the `bots`, `bot_users`, `bot_state`, and `webhook_logs` tables along with `auth.uid()` RLS policies.

---

## Local Development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Author & Support

Built by **Durgesh ([Duwebs](https://github.com/Duwebs))** · Support: `openmailon@gmail.com`
