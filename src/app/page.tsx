import Link from "next/link";
import { ArrowRight, Webhook, ShieldCheck, Terminal, Zap } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-zinc-100 selection:bg-emerald-500/30">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#222222] bg-black/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-display text-2xl font-bold uppercase tracking-wider text-white">
              Duhook
            </span>
            <span className="rounded-full border border-[#222222] bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-mono text-zinc-400">
              v1.0
            </span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="#how-it-works"
              className="hidden sm:inline text-xs text-zinc-400 hover:text-white transition-colors"
            >
              How it works
            </a>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black font-semibold px-3.5 py-2 text-xs transition-colors"
            >
              Open Console
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-5xl mx-auto px-4 pt-16 pb-20">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#222222] bg-[#0a0a0a] px-3 py-1 text-[11px] font-mono text-emerald-400 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            ₹0/mo Serverless · No Credit Card Required
          </div>

          <h1
            style={{ fontFamily: "var(--font-instrument-serif), serif" }}
            className="text-5xl sm:text-7xl font-normal tracking-tight leading-[1.0] text-[#fcfdff]"
          >
            Host Telegram Bots.
            <br />
            <span className="text-[#a1a4a5]">Zero Servers.</span>
          </h1>

          <p className="mt-5 text-sm sm:text-base text-[#fcfdff]/80 leading-relaxed max-w-xl">
            Replace 24/7 polling scripts with instant serverless webhooks.
            Manage tokens, verify secret headers, and inspect live execution
            logs from one matte-black control plane.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-[#fcfdff] hover:bg-zinc-200 text-black font-semibold px-5 py-3 text-sm transition-colors"
            >
              Start Hosting Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.14] bg-[#0a0a0c] hover:bg-[#101012] text-[#fcfdff] px-5 py-3 text-sm font-medium transition-colors"
            >
              How It Works
            </a>
          </div>
        </div>

        {/* Terminal Preview */}
        <div className="mt-12 rounded-2xl border border-[#222222] bg-[#0a0a0a] p-4 sm:p-5 font-mono text-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#222222] text-zinc-500">
            <span>POST /api/webhook/[botId]</span>
            <span className="text-emerald-400">200 OK · 42ms</span>
          </div>
          <pre className="mt-3 text-zinc-300 overflow-x-auto leading-relaxed">
{`{
  "update_id": 89412031,
  "header": "X-Telegram-Bot-Api-Secret-Token: verified",
  "status": "ACTIVE",
  "runtime": "vercel-serverless"
}`}
          </pre>
        </div>

        {/* Features */}
        <section className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#222222] bg-[#0a0a0a] p-5">
            <Webhook className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">
              1-Click Webhooks
            </h2>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              Set, check, or pause Telegram webhooks in one tap without touching
              curl or terminal commands.
            </p>
          </div>

          <div className="rounded-2xl border border-[#222222] bg-[#0a0a0a] p-5">
            <ShieldCheck className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">
              Secret Verified
            </h2>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              Every incoming request is validated with{" "}
              <code className="text-zinc-200">
                X-Telegram-Bot-Api-Secret-Token
              </code>{" "}
              before execution.
            </p>
          </div>

          <div className="rounded-2xl border border-[#222222] bg-[#0a0a0a] p-5">
            <Terminal className="w-5 h-5 text-emerald-400 mb-3" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">
              Live Event Logs
            </h2>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              Inspect update types, user IDs, execution latency (ms), and error
              traces in real time.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mt-20">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 uppercase mb-2">
            <Zap className="w-3.5 h-3.5" />3 Simple Steps
          </div>
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide">
            Deploy in 60 Seconds
          </h2>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono text-xs">
            <div className="rounded-xl border border-[#222222] bg-[#0a0a0a] p-4">
              <div className="text-zinc-500 mb-1">01</div>
              <div className="text-sm font-sans font-semibold text-white">
                Connect Bot Token
              </div>
              <p className="mt-1 text-zinc-400 font-sans">
                Paste your @BotFather token and generate a webhook secret.
              </p>
            </div>
            <div className="rounded-xl border border-[#222222] bg-[#0a0a0a] p-4">
              <div className="text-zinc-500 mb-1">02</div>
              <div className="text-sm font-sans font-semibold text-white">
                Activate Webhook
              </div>
              <p className="mt-1 text-zinc-400 font-sans">
                Tap Set to register your serverless endpoint with Telegram.
              </p>
            </div>
            <div className="rounded-xl border border-[#222222] bg-[#0a0a0a] p-4">
              <div className="text-zinc-500 mb-1">03</div>
              <div className="text-sm font-sans font-semibold text-white">
                Monitor Live
              </div>
              <p className="mt-1 text-zinc-400 font-sans">
                Track updates today, last ping, and full error traces.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#222222] py-6 text-center text-xs font-mono text-zinc-500">
        © {new Date().getFullYear()} Duhook · Zero-Cost Serverless Bot Hosting
      </footer>
    </div>
  );
}
