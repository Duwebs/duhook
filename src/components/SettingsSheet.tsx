"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Copy, Check, RefreshCw, LogOut } from "lucide-react";

interface SettingsSheetProps {
  open: boolean;
  userEmail: string;
  copyrightYear: string;
  onClose: () => void;
  onSignOut: () => Promise<void>;
  onClearDiagnostics: () => void;
  onNotify: (msg: string) => void;
}

function generateHexSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export default function SettingsSheet({
  open,
  userEmail,
  copyrightYear,
  onClose,
  onSignOut,
  onClearDiagnostics,
  onNotify,
}: SettingsSheetProps) {
  const [defaultEntry, setDefaultEntry] = useState("bot.py");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [logLines, setLogLines] = useState("100");
  const [baseUrl, setBaseUrl] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmLogout(false);
      return;
    }
    setBaseUrl(window.location.origin);
    setDefaultEntry(localStorage.getItem("duhook_default_entry") || "bot.py");
    setLogLines(localStorage.getItem("duhook_log_lines") || "100");
    const savedSecret = localStorage.getItem("duhook_default_secret");
    if (savedSecret) {
      setWebhookSecret(savedSecret);
    } else {
      const fresh = generateHexSecret();
      localStorage.setItem("duhook_default_secret", fresh);
      setWebhookSecret(fresh);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const copyText = async (key: string, value: string, label: string) => {
    navigator.vibrate?.(8);
    await navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    onNotify(`${label} copied`);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-white/[0.08] bg-[#0A0A0A] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-white/[0.08]">
          <div>
            <h2
              style={{ fontFamily: "var(--font-inter), sans-serif" }}
              className="text-base font-semibold tracking-tight text-white"
            >
              Settings
            </h2>
            <p className="text-xs text-[#8E8E93] mt-0.5">
              Account, runner defaults, and diagnostics
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-1 rounded-xl text-[#8E8E93] hover:text-white hover:bg-[#141414] transition-colors"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Account */}
          <section className="rounded-2xl border border-white/[0.08] bg-black p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#A1A1AA]">Account</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Active session
              </span>
            </div>
            <div className="text-xs font-mono text-white truncate">
              {userEmail}
            </div>
          </section>

          {/* Runner & Webhooks */}
          <section className="rounded-2xl border border-white/[0.08] bg-black p-4 space-y-3.5">
            <div className="text-xs font-medium text-[#A1A1AA]">
              Runner &amp; Webhooks
            </div>

            <div>
              <label className="block text-[11px] text-[#737373] mb-1">
                Default entry file
              </label>
              <input
                type="text"
                value={defaultEntry}
                onChange={(e) => {
                  setDefaultEntry(e.target.value);
                  localStorage.setItem("duhook_default_entry", e.target.value);
                }}
                className="w-full rounded-xl border border-white/[0.08] bg-[#0A0A0A] px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-white/25"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-[#737373]">
                  Webhook secret
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = generateHexSecret();
                    setWebhookSecret(next);
                    localStorage.setItem("duhook_default_secret", next);
                    onNotify("Webhook secret regenerated");
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] hover:text-white transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText("secret", webhookSecret, "Webhook secret")
                }
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0A0A0A] px-3 py-2 text-[11px] font-mono text-[#A1A1AA] hover:text-white transition-colors"
              >
                <span className="truncate">{webhookSecret}</span>
                {copiedKey === "secret" ? (
                  <Check className="w-3.5 h-3.5 text-white shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>

            <div>
              <span className="block text-[11px] text-[#737373] mb-1">
                Base URL
              </span>
              <button
                type="button"
                onClick={() => copyText("baseUrl", baseUrl, "Base URL")}
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0A0A0A] px-3 py-2 text-[11px] font-mono text-[#A1A1AA] hover:text-white transition-colors"
              >
                <span className="truncate">{baseUrl}</span>
                {copiedKey === "baseUrl" ? (
                  <Check className="w-3.5 h-3.5 text-white shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>
          </section>

          {/* Logs & Diagnostics */}
          <section className="rounded-2xl border border-white/[0.08] bg-black p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Logs &amp; Diagnostics
              </span>
              <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0A0A0A] p-0.5 text-[11px]">
                {["50", "100", "200"].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      setLogLines(count);
                      localStorage.setItem("duhook_log_lines", count);
                    }}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      logLines === count
                        ? "bg-[#262626] text-white font-medium"
                        : "text-[#737373] hover:text-white"
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    "diag",
                    `user=${userEmail}\nbase_url=${baseUrl}\nentry=${defaultEntry}\nlog_lines=${logLines}`,
                    "Diagnostics"
                  )
                }
                className="flex-1 h-9 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] text-xs font-medium text-white transition-colors"
              >
                Copy diagnostics
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearDiagnostics();
                  onNotify("Local cache cleared");
                }}
                className="flex-1 h-9 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] text-xs font-medium text-white transition-colors"
              >
                Clear cache
              </button>
            </div>
          </section>

          {/* Legal & Support */}
          <section className="rounded-2xl border border-white/[0.08] bg-black p-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#8E8E93]">
              <Link
                href="/terms"
                onClick={onClose}
                className="no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
              >
                Terms
              </Link>
              <Link
                href="/privacy"
                onClick={onClose}
                className="no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
              >
                Privacy
              </Link>
              <a
                href="mailto:openmailon@gmail.com"
                className="no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
              >
                Support
              </a>
            </div>
            <div className="text-[11px] text-[#52525B]">
              © {copyrightYear} Duhook
            </div>
          </section>

          {/* Log out */}
          {!confirmLogout ? (
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] text-xs font-medium text-red-400 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setConfirmLogout(false)}
                className="flex-1 h-10 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] text-xs font-medium text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={async () => {
                  setSigningOut(true);
                  await onSignOut();
                  onClose();
                }}
                className="flex-1 h-10 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold text-xs transition-colors"
              >
                {signingOut ? "Signing out..." : "Confirm log out"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
