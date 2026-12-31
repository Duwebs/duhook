# Duhook (`v1.3.0`)

A minimal, matte-black **serverless Telegram bot control plane** and multi-tenant Python bot runner built with Next.js, Supabase, and Vercel.

**Live:** [https://duhook.vercel.app](https://duhook.vercel.app)

---

## Features

- **GitHub & ZIP Deployment**: Connect your GitHub account (public or private repositories, with automatic public-repo clone fallback if an OAuth token expires) or upload a `.zip` bundle (up to 5 MB) to run Python Telegram bots.
- **Vercel-Style Environment Variables (`.env`)**:
  - `Secret` (masked write-only) and `Config` (readable) variable rows.
  - Bulk `.env` paste and `.env` file import (`Import .env`), persisted in `bot_state`.
  - Automatic `setWebhook` registration when `BASE_URL` and `WEBHOOK_SECRET` are configured.
- **Multi-Tenant Runner & Zero-Disk Streaming Proxy**:
  - External Python runner (`duhook-runner`) allocates an isolated local `PORT` (`8000+`) per bot and exposes `/b/{bot_id}/s/{token}`, `/b/{bot_id}/d/{token}`, `/b/{bot_id}/health`, and `/b/{bot_id}/webhook/telegram` (plus legacy root routes).
  - Streams media directly with HTTP `Range` (`206 Partial Content`) header forwarding without buffering to disk.
- **Guarded GitHub Auto-Restart (`/deploy/github`)**:
  - Verifies `X-Hub-Signature-256` / `X-Deploy-Secret` against `DEPLOY_WEBHOOK_SECRET` on pushes to `main`.
  - Snapshots the working bot directory, pulls `origin/main`, restarts the runner, polls `/health` for 20s, and automatically rolls back on failure.
- **Serverless Webhook Routing & Live Logs**:
  - Validates `X-Telegram-Bot-Api-Secret-Token` with timing-safe comparison (`crypto.timingSafeEqual`).
  - Live webhook delivery logs and 5-second auto-refresh Python `stdout`/`stderr` runner logs.
- **Security & Auth Hygiene**:
  - Custom Google OAuth callback (`duhook.vercel.app`), GitHub OAuth `linkIdentity` + encrypted `HttpOnly` `duhook_owner_uid` cookie for seamless bot ownership recovery across reconnects.
  - GitHub tokens encrypted with AES-256-GCM in `HttpOnly` cookies (`duhook_gh_token`).
  - Row Level Security (RLS) scoped to `auth.uid()` on all Supabase tables + strict security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`).
- **SEO Ready**: Dynamic `/sitemap.xml`, `/robots.txt`, OpenGraph/Twitter metadata, canonical URLs, and `SoftwareApplication` JSON-LD.

---

## Tech Stack

- **Frontend / API**: Next.js 15 (App Router), React 19, Tailwind CSS
- **Auth & Database**: Supabase (Email/Password, Google OAuth, GitHub OAuth, PostgreSQL + RLS)
- **Bot Runner**: External Python runner (`duhook-runner` on Hugging Face Spaces) with dynamic ports & streaming reverse proxy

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

# Optional: Runner URL, cookie encryption, and webhook base URL
RUNNER_URL=https://duwebs-duhook-runner.hf.space
GH_COOKIE_SECRET=your_random_32_byte_secret
BOT_WEBHOOK_BASE_URL=https://duhook.vercel.app
```

On the external `duhook-runner` Space, optionally set `DEPLOY_WEBHOOK_SECRET` to enable guarded GitHub `main`-branch auto-restarts.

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
