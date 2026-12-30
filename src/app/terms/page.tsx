import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-black text-white px-5 py-12">
      <div className="max-w-2xl mx-auto space-y-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-[#8E8E93] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Duhook
        </Link>

        <h1
          style={{ fontFamily: "var(--font-instrument-serif), serif" }}
          className="text-4xl font-normal tracking-tight text-white"
        >
          Terms of Service
        </h1>

        <div className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 space-y-4 text-sm text-[#A1A1AA] leading-relaxed">
          <p>
            Duhook provides serverless Telegram webhook routing and bot runner
            hosting on an &ldquo;as-is&rdquo; basis without uptime guarantees.
          </p>
          <p>
            You are solely responsible for the Telegram bot tokens, source code,
            and messages processed through your connected bots. Bots used for
            spam, abuse, or illegal activity may be suspended without notice.
          </p>
          <p>
            We may update or discontinue parts of the free service at any time.
          </p>
        </div>
      </div>
    </main>
  );
}
