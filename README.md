# Zero-Cost Serverless Bot Control Plane (No-Card Architecture)

A matte-black, mobile-first "mini-Railway" dashboard and serverless Telegram bot webhook runtime built with **Next.js + Tailwind CSS + Supabase**, designed to run permanently at **₹0 cost** on Vercel's Hobby (Free) tier without a credit card.

## Features
- **Matte-Black Mobile-First UI:** `#000000` background, `#0a0a0a` cards, `#222222` borders, light-mode parity toggle, bottom-sheet modals, and tactile haptic feedback.
- **Dynamic Webhook Endpoint (`/api/webhook/[botId]`):** Validates `X-Telegram-Bot-Api-Secret-Token` (`401` on mismatch), routes updates modularly, logs execution time & errors to Supabase, and always returns `200 OK` quickly to prevent Telegram retry loops.
- **One-Click Webhook Controls:** `Set Webhook`, `Check Status` (`getWebhookInfo`), and `Delete Webhook` directly from the dashboard.
- **Python Serverless Handler (`api/webhook.py`):** Drop-in example showing how to migrate a `run_polling()` Python Telegram bot to a zero-cost Vercel webhook.

---

## 1. Setup Supabase (Free Tier, No Card)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard.
3. Paste and run the contents of [`schema.sql`](./schema.sql) to create `bots`, `bot_users`, `bot_state`, and `webhook_logs`.
4. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

---

## 2. Deploy to Vercel (Free Tier, No Card)
1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Add the environment variables from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `BOT_WEBHOOK_BASE_URL` (set to your Vercel URL, e.g. `https://your-app.vercel.app`)
4. Click **Deploy**.

---

## 3. Local Development & Testing
```bash
pnpm install
cp .env.example .env.local
# Fill in your Supabase credentials in .env.local
pnpm dev
```

### Verify Webhook with Telegram `getWebhookInfo`
Once deployed, open your dashboard, tap **Add Bot**, generate a secret token, save, and tap **Set**. You can also verify directly via `curl`:
```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```
