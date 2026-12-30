import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>

        <div className="rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 space-y-4 text-sm text-[#A1A1AA] leading-relaxed">
          <p>
            Duhook stores your account email, bot configuration, Telegram bot
            tokens, and recent webhook event logs solely to operate your bots.
          </p>
          <p>
            We do not sell your data or share your bot tokens with third
            parties. You can permanently delete any bot and its associated
            records from your dashboard at any time.
          </p>
          <p>
            For data deletion or privacy requests, contact{" "}
            <a
              href="mailto:respectosm@gmail.com"
              className="text-white underline underline-offset-4"
            >
              respectosm@gmail.com
            </a>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
