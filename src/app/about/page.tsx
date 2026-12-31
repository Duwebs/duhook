import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import DuhookMark from "@/components/DuhookMark";
import VersionBadge from "@/components/VersionBadge";

export const metadata = {
  title: "About — Duhook",
  description:
    "Duhook is an independent webhook control plane and bot runner for Telegram bots, built by Duwebs.",
  alternates: {
    canonical: "https://duhook.vercel.app/about",
  },
};

export default function AboutPage() {
  const currentYear = new Date().getUTCFullYear();
  const copyrightYear = currentYear > 2026 ? `2026–${currentYear}` : "2026";

  return (
    <div className="min-h-dvh bg-black text-white relative overflow-x-hidden flex flex-col">
      {/* Subtle top-right emerald radial wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] z-0"
        style={{
          background:
            "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.12), rgba(52, 211, 153, 0.04) 40%, transparent 72%)",
        }}
      />

      <main className="relative z-10 flex-1 max-w-2xl w-full mx-auto px-5 py-12 space-y-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[40px] text-xs text-[#8E8E93] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Duhook
          </Link>
          <DuhookMark size={24} />
        </div>

        {/* Hero / Thesis */}
        <section className="space-y-3">
          <h1
            style={{ fontFamily: "var(--font-instrument-serif), serif" }}
            className="text-4xl sm:text-5xl font-normal tracking-tight text-white"
          >
            About Duhook
          </h1>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Duhook is an independent webhook control plane and lightweight bot
            runner for Telegram bots—built to let developers connect tokens,
            verify secret headers, and deploy from GitHub or ZIP bundles without
            maintaining idle servers. It is an independent project, not a
            VC-backed startup or an enterprise SLA platform.
          </p>
        </section>

        {/* Why It Exists & Limits */}
        <section className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-6 space-y-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.09), transparent 65%)",
            }}
          />

          <div className="relative z-10 space-y-4 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            <div>
              <h2 className="text-sm font-semibold text-white mb-1">
                Webhooks over idle polling
              </h2>
              <p>
                Serverless webhook routing wakes up only when Telegram delivers
                an update, avoiding wasted compute. For custom Python bots that
                require persistent polling, Duhook pairs with an external runner.
              </p>
            </div>

            <div className="border-t border-white/[0.06] pt-4">
              <h2 className="text-sm font-semibold text-white mb-1">
                Security &amp; bounded execution
              </h2>
              <p>
                Incoming webhook calls are verified against{" "}
                <code className="font-mono text-zinc-200 text-xs">
                  X-Telegram-Bot-Api-Secret-Token
                </code>{" "}
                with bounded execution windows (10s webhook / 60s runner).
                Bot tokens can be revoked anytime via{" "}
                <code className="font-mono text-zinc-200 text-xs">
                  @BotFather
                </code>
                , and GitHub connections use scoped{" "}
                <code className="font-mono text-zinc-200 text-xs">repo</code>{" "}
                access stored in encrypted HttpOnly cookies.
              </p>
            </div>
          </div>
        </section>

        {/* Built by Duwebs */}
        <section className="rounded-2xl border border-white/[0.09] bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-6 space-y-3">
          <h2 className="text-sm font-semibold text-white">Built by Duwebs</h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            Created and maintained by Durgesh (Duwebs) at{" "}
            <Link
              href="/"
              className="text-zinc-200 no-underline hover:underline"
            >
              https://duhook.vercel.app
            </Link>
            . For bug reports, feedback, or support, email{" "}
            <a
              href="mailto:openmailon@gmail.com"
              className="text-zinc-200 no-underline hover:underline"
            >
              openmailon@gmail.com
            </a>
            .
          </p>
          <div className="pt-1">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold px-4 py-2 text-xs transition-colors"
            >
              Open Console
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/[0.08] py-6 px-5">
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#737373]">
          <div className="flex items-center gap-2.5">
            <span>© {copyrightYear} Duhook</span>
            <VersionBadge />
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/terms"
              className="text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
            >
              Terms of Service
            </Link>
            <Link
              href="/privacy"
              className="text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
            >
              Privacy Policy
            </Link>
            <a
              href="mailto:openmailon@gmail.com"
              className="text-[#8E8E93] no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
            >
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
