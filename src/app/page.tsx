import Link from "next/link";
import DuhookMark from "@/components/DuhookMark";
import CopySnippetButton from "@/components/CopySnippetButton";
import LandingScrollEffects from "@/components/LandingScrollEffects";
import {
  ArrowRight,
  Webhook,
  ShieldCheck,
  Terminal,
  Zap,
  CheckCircle2,
  XCircle,
} from "lucide-react";

export default function LandingPage() {
  const currentYear = new Date().getUTCFullYear();
  const copyrightYear = currentYear > 2026 ? `2026–${currentYear}` : "2026";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Duhook",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    url: "https://duhook.vercel.app",
    description:
      "Serverless Telegram bot control plane and isolated Python runner with GitHub/ZIP deploys, .env secret management, HTTP Range streaming proxy, and live logs.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    author: {
      "@type": "Person",
      name: "Durgesh (Duwebs)",
      url: "https://github.com/Duwebs",
    },
  };

  return (
    <div className="min-h-dvh bg-black text-[#fcfdff] selection:bg-[#11ff99]/25 relative overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingScrollEffects />
      {/* Atmospheric Top Glow (Resend / Railway style) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px]"
        style={{
          background:
            "radial-gradient(ellipse 75% 50% at 50% -15%, rgba(17,255,153,0.14), rgba(59,158,255,0.06) 50%, transparent 80%)",
        }}
      />

      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DuhookMark size={28} />
            <span
              style={{ fontFamily: "var(--font-instrument-serif), serif" }}
              className="text-2xl tracking-tight text-[#fcfdff]"
            >
              Duhook
            </span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="#compare"
              className="hidden sm:inline text-xs text-[#a1a4a5] hover:text-[#fcfdff] transition-colors"
            >
              Why Duhook
            </a>
            <a
              href="#how-it-works"
              className="hidden sm:inline text-xs text-[#a1a4a5] hover:text-[#fcfdff] transition-colors"
            >
              Docs
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-[#fcfdff] hover:bg-zinc-200 text-black font-semibold px-3.5 py-2 text-xs transition-colors"
            >
              Open Console
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative max-w-5xl mx-auto px-4 pt-16 sm:pt-24 pb-24">
        {/* Centered Hero */}
        <div className="text-center max-w-3xl mx-auto animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#0a0a0c] px-3.5 py-1 text-[11px] font-mono text-[#a1a4a5] mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-[#11ff99]" />
            Serverless Telegram Webhooks
          </div>

          <h1
            style={{ fontFamily: "var(--font-instrument-serif), serif" }}
            className="text-5xl sm:text-7xl font-normal tracking-tight leading-[0.98] text-[#fcfdff]"
          >
            Host Telegram Bots.
            <br />
            <span className="text-[#a1a4a5]">Zero Servers.</span>
          </h1>

          <p className="mt-6 text-sm sm:text-base text-[#fcfdff]/75 leading-relaxed max-w-xl mx-auto">
            Deploy Telegram bots from GitHub or ZIP bundles with verified
            webhooks, isolated Python runner ports, .env secrets, HTTP Range
            streaming proxy, and live logs.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-[#fcfdff] hover:bg-zinc-200 active:scale-[0.98] text-black font-semibold px-6 py-3 text-sm transition-all"
            >
              Start Hosting Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0a0a0c] hover:bg-[#101012] active:scale-[0.98] text-[#fcfdff] px-6 py-3 text-sm font-medium transition-all"
            >
              See How It Works
            </a>
          </div>
        </div>

        {/* Live Console Visual Mockup */}
        <div
          data-preview-parallax=""
          className="mt-14 rounded-2xl border border-white/[0.1] bg-[#0a0a0c] p-1.5 shadow-[0_0_80px_-20px_rgba(17,255,153,0.18)] will-change-transform"
        >
          <div className="rounded-xl border border-white/[0.06] bg-black p-4 sm:p-6 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
              <span className="text-[#a1a4a5]">
                duhook.vercel.app/dashboard
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/25 px-2.5 py-0.5 text-[10px] text-[#10B981]">
                ● 200 OK · 38ms
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-[#0a0a0c] p-3.5">
                <div className="text-[10px] text-[#a1a4a5] uppercase">
                  Active Bot
                </div>
                <div className="text-sm font-semibold text-[#fcfdff] mt-1">
                  TempMailBot
                </div>
                <div className="text-[11px] text-[#11ff99] mt-0.5">
                  Webhook Verified
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#0a0a0c] p-3.5">
                <div className="text-[10px] text-[#a1a4a5] uppercase">
                  Pending Updates
                </div>
                <div className="text-xl font-bold text-[#fcfdff] mt-1">0</div>
                <div className="text-[11px] text-[#a1a4a5] mt-0.5">
                  Zero retry loops
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#0a0a0c] p-3.5">
                <div className="text-[10px] text-[#a1a4a5] uppercase">
                  Runtime
                </div>
                <div className="text-xl font-bold text-[#11ff99] mt-1">
                  Edge
                </div>
                <div className="text-[11px] text-[#a1a4a5] mt-0.5">
                  On-demand execution
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stack Strip */}
        <div className="mt-12 text-center">
          <p className="text-[11px] font-mono uppercase tracking-widest text-[#888e90]">
            Built on Vercel Edge · Supabase PostgreSQL · Telegram Bot API ·
            Python & Node.js
          </p>
        </div>

        {/* Features */}
        <section className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            data-reveal=""
            className="reveal-on-scroll rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-5 hover:border-white/[0.16] hover:-translate-y-0.5 transition-all duration-200"
          >
            <Webhook className="w-5 h-5 text-[#10B981] mb-3" />
            <h2 className="text-base font-semibold text-[#fcfdff]">
              GitHub &amp; ZIP Runner
            </h2>
            <p className="mt-1.5 text-xs text-[#a1a4a5] leading-relaxed">
              Deploy Python bots from public or private GitHub repos or .zip
              archives, each isolated on its own runner port and .env config.
            </p>
          </div>

          <div
            data-reveal=""
            className="reveal-on-scroll rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-5 hover:border-white/[0.16] hover:-translate-y-0.5 transition-all duration-200"
          >
            <ShieldCheck className="w-5 h-5 text-[#10B981] mb-3" />
            <h2 className="text-base font-semibold text-[#fcfdff]">
              Verified Webhooks &amp; Proxy
            </h2>
            <p className="mt-1.5 text-xs text-[#a1a4a5] leading-relaxed">
              Strict{" "}
              <code className="text-[#fcfdff]">
                X-Telegram-Bot-Api-Secret-Token
              </code>{" "}
              checks, auto webhook registration, and zero-disk HTTP Range
              streaming.
            </p>
          </div>

          <div
            data-reveal=""
            className="reveal-on-scroll rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-5 hover:border-white/[0.16] hover:-translate-y-0.5 transition-all duration-200"
          >
            <Terminal className="w-5 h-5 text-[#10B981] mb-3" />
            <h2 className="text-base font-semibold text-[#fcfdff]">
              Live Logs &amp; Auto-Rollback
            </h2>
            <p className="mt-1.5 text-xs text-[#a1a4a5] leading-relaxed">
              Inspect 5s auto-refresh Python stdout/stderr logs, webhook
              latency, and guarded main-branch auto-restarts with health
              rollback.
            </p>
          </div>
        </section>

        {/* Comparison */}
        <section id="compare" className="mt-20">
          <div className="text-center mb-8">
            <h2
              style={{ fontFamily: "var(--font-instrument-serif), serif" }}
              className="text-3xl sm:text-4xl font-normal text-[#fcfdff]"
            >
              Why developers switch to Duhook
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div
              data-reveal=""
              className="reveal-on-scroll rounded-xl border border-white/[0.06] bg-[#0a0a0c] p-5 space-y-3"
            >
              <div className="text-sm font-semibold text-[#a1a4a5]">
                Traditional VPS / PaaS
              </div>
              <div className="flex items-center gap-2 text-[#a1a4a5]">
                <XCircle className="w-4 h-4 text-[#ff2047] shrink-0" />
                $5–$20/month per bot
              </div>
              <div className="flex items-center gap-2 text-[#a1a4a5]">
                <XCircle className="w-4 h-4 text-[#ff2047] shrink-0" />
                Requires international credit card
              </div>
              <div className="flex items-center gap-2 text-[#a1a4a5]">
                <XCircle className="w-4 h-4 text-[#ff2047] shrink-0" />
                24/7 polling scripts crash &amp; sleep
              </div>
            </div>

            <div
              data-reveal=""
              className="reveal-on-scroll rounded-xl border border-[#11ff99]/30 bg-[#0a0a0c] p-5 space-y-3"
            >
              <div className="text-sm font-semibold text-[#11ff99]">
                Duhook Serverless
              </div>
              <div className="flex items-center gap-2 text-[#fcfdff]">
                <CheckCircle2 className="w-4 h-4 text-[#11ff99] shrink-0" />
                $0/month forever on free tier
              </div>
              <div className="flex items-center gap-2 text-[#fcfdff]">
                <CheckCircle2 className="w-4 h-4 text-[#11ff99] shrink-0" />
                No credit card required
              </div>
              <div className="flex items-center gap-2 text-[#fcfdff]">
                <CheckCircle2 className="w-4 h-4 text-[#11ff99] shrink-0" />
                Instant webhooks + live Supabase logs
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mt-20">
          <div className="flex items-center gap-2 text-xs font-mono text-[#11ff99] uppercase mb-2">
            <Zap className="w-3.5 h-3.5" />3 Simple Steps
          </div>
          <h2
            style={{ fontFamily: "var(--font-instrument-serif), serif" }}
            className="text-3xl sm:text-4xl font-normal text-[#fcfdff]"
          >
            Deploy in 60 seconds
          </h2>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono text-xs">
            <div
              data-reveal=""
              className="reveal-on-scroll rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-4"
            >
              <div className="text-[#888e90] mb-1">01</div>
              <div className="text-sm font-sans font-semibold text-[#fcfdff]">
                Connect Repo or ZIP
              </div>
              <p className="mt-1 text-[#a1a4a5] font-sans">
                Pick a GitHub repo or upload a .zip bundle with your @BotFather
                token.
              </p>
            </div>
            <div
              data-reveal=""
              className="reveal-on-scroll rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-4"
            >
              <div className="text-[#888e90] mb-1">02</div>
              <div className="text-sm font-sans font-semibold text-[#fcfdff]">
                Configure .env &amp; Webhook
              </div>
              <p className="mt-1 text-[#a1a4a5] font-sans">
                Import or paste Secret/Config variables—ports and webhooks wire
                up on save.
              </p>
            </div>
            <div
              data-reveal=""
              className="reveal-on-scroll rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-4"
            >
              <div className="text-[#888e90] mb-1">03</div>
              <div className="text-sm font-sans font-semibold text-[#fcfdff]">
                Monitor &amp; Stream
              </div>
              <p className="mt-1 text-[#a1a4a5] font-sans">
                Watch live Python logs, webhook pings, and Range-ready
                streaming routes.
              </p>
            </div>
          </div>

          {/* Endpoint & Limits Strip */}
          <div className="mt-4 rounded-xl border border-white/[0.09] bg-[#070707] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
              <span className="font-semibold text-white">
                Endpoint &amp; Limits
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#8E8E93]">
                <span>Header: X-Telegram-Bot-Api-Secret-Token</span>
                <span>Timeout: 10s webhook / 60s runner</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#050505] px-3 py-2">
              <code className="text-[11px] font-mono text-zinc-300 truncate">
                curl -X POST &quot;https://api.telegram.org/bot&lt;TOKEN&gt;/setWebhook&quot; -d &quot;url=https://duhook.vercel.app/api/webhook/&lt;BOT_ID&gt;&quot; -d &quot;secret_token=&lt;SECRET&gt;&quot;
              </code>
              <CopySnippetButton
                text={`curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" -d "url=https://duhook.vercel.app/api/webhook/<BOT_ID>" -d "secret_token=<SECRET>"`}
              />
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mt-20 rounded-2xl border border-white/[0.1] bg-[#0a0a0c] p-8 text-center">
          <h2
            style={{ fontFamily: "var(--font-instrument-serif), serif" }}
            className="text-3xl sm:text-4xl font-normal text-[#fcfdff]"
          >
            Ready to connect your bot?
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#a1a4a5]">
            Open the console to register a bot token and set your webhook.
          </p>
          <div className="mt-6">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-[#fcfdff] hover:bg-zinc-200 text-black font-semibold px-6 py-3 text-sm transition-colors"
            >
              Open Console
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] bg-black py-7 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#737373]">
          <div className="flex items-center gap-2">
            <DuhookMark size={20} />
            <span>© {copyrightYear} Duhook · Serverless Bot Hosting</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/about"
              className="inline-flex items-center min-h-[40px] px-1 text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              About
            </Link>
            <Link
              href="/terms"
              className="inline-flex items-center min-h-[40px] px-1 text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              Terms of Service
            </Link>
            <Link
              href="/privacy"
              className="inline-flex items-center min-h-[40px] px-1 text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              Privacy Policy
            </Link>
            <a
              href="mailto:openmailon@gmail.com"
              className="inline-flex items-center min-h-[40px] px-1 text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
