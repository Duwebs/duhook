"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Copy, Check, RefreshCw, LogOut, Trash2 } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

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

const CANONICAL_BASE_URL = "https://duhook.vercel.app";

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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [confirmGhDisconnect, setConfirmGhDisconnect] = useState(false);
  const [ghDisconnecting, setGhDisconnecting] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [ghStatus, setGhStatus] = useState<{
    connected: boolean;
    username?: string;
  }>({ connected: false });

  useEffect(() => {
    if (!confirmGhDisconnect) return;
    const timer = setTimeout(() => setConfirmGhDisconnect(false), 5000);
    return () => clearTimeout(timer);
  }, [confirmGhDisconnect]);

  useEffect(() => {
    if (!open) {
      setConfirmLogout(false);
      setConfirmGhDisconnect(false);
      setGhError(null);
      return;
    }
    fetch("/api/github/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setGhStatus({ connected: Boolean(d.connected), username: d.username }))
      .catch(() => null);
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

  const maskedSecret =
    webhookSecret.length > 10
      ? `${webhookSecret.slice(0, 6)}••••${webhookSecret.slice(-4)}`
      : "••••••••";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-3"
      onClick={onClose}
    >
      <div
        className="animate-modal-in relative w-[calc(100%-24px)] max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-white/[0.09] bg-[#070707] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle top-right emerald/mint corner glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.14), rgba(52, 211, 153, 0.05) 35%, transparent 65%)",
          }}
        />

        <div className="relative z-10">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <h2
              style={{ fontFamily: "var(--font-inter), sans-serif" }}
              className="text-sm font-semibold tracking-tight text-white"
            >
              Settings
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="p-2 -mr-1.5 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#8E8E93] hover:text-white hover:bg-white/[0.06] transition-colors"
              aria-label="Close settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Account + GitHub row */}
          <div className="px-4 py-3 border-b border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-zinc-200 truncate">
                {userEmail}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Active
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#737373]">
                GitHub{" "}
                {ghStatus.connected && ghStatus.username ? (
                  <span className="font-mono text-zinc-300 ml-1">
                    @{ghStatus.username}
                  </span>
                ) : (
                  <span className="text-[#52525B] ml-1">Not connected</span>
                )}
              </span>
              {ghStatus.connected ? (
                confirmGhDisconnect ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={ghDisconnecting}
                      onClick={async () => {
                        setGhDisconnecting(true);
                        setGhError(null);
                        try {
                          const res = await fetch("/api/github/disconnect", {
                            method: "POST",
                          });
                          if (!res.ok) {
                            throw new Error("Disconnect failed");
                          }
                          localStorage.removeItem("duhook_gh_connecting");
                          setGhStatus({ connected: false });
                          setConfirmGhDisconnect(false);
                          onNotify("GitHub disconnected");
                        } catch {
                          setGhError("Could not disconnect GitHub. Try again.");
                        } finally {
                          setGhDisconnecting(false);
                        }
                      }}
                      className="px-2 py-0.5 rounded-md border border-red-500/30 bg-red-500/10 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50 transition-colors"
                    >
                      {ghDisconnecting ? "..." : "Confirm disconnect"}
                    </button>
                    <button
                      type="button"
                      disabled={ghDisconnecting}
                      onClick={() => setConfirmGhDisconnect(false)}
                      className="px-2 py-0.5 rounded-md border border-white/[0.08] bg-black text-[11px] text-[#A1A1AA] hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmGhDisconnect(true)}
                    className="text-[#8E8E93] hover:text-white transition-colors"
                  >
                    Disconnect
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    localStorage.setItem("duhook_gh_connecting", "1");
                    const redirectUrl =
                      window.location.hostname === "localhost"
                        ? `${window.location.origin}/dashboard`
                        : "https://duhook.vercel.app/dashboard";
                    await getSupabaseBrowser().auth.signInWithOAuth({
                      provider: "github",
                      options: { scopes: "repo", redirectTo: redirectUrl },
                    });
                  }}
                  className="text-zinc-200 hover:text-white transition-colors"
                >
                  Connect
                </button>
              )}
            </div>
            {ghError && (
              <div className="text-[11px] text-red-300">{ghError}</div>
            )}
          </div>

          {/* Runner & Webhooks */}
          <div className="px-4 py-3 border-b border-white/[0.06] space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">
                  Entry file
                </label>
                <input
                  type="text"
                  value={defaultEntry}
                  onChange={(e) => {
                    setDefaultEntry(e.target.value);
                    localStorage.setItem("duhook_default_entry", e.target.value);
                  }}
                  className="w-full h-8 rounded-lg border border-white/[0.08] bg-black px-2.5 text-xs font-mono text-white focus:outline-none focus:border-white/25"
                />
              </div>

              <div>
                <span className="block text-[11px] text-[#737373] mb-1">
                  Base URL
                </span>
                <button
                  type="button"
                  onClick={() => copyText("baseUrl", CANONICAL_BASE_URL, "Base URL")}
                  className="w-full h-8 flex items-center justify-between gap-1.5 rounded-lg border border-white/[0.08] bg-black px-2.5 text-[11px] font-mono text-[#A1A1AA] hover:text-white transition-colors"
                >
                  <span className="truncate">
                    {copiedKey === "baseUrl" ? "Copied" : "duhook.vercel.app"}
                  </span>
                  {copiedKey === "baseUrl" ? (
                    <Check className="w-3 h-3 text-[#10B981] shrink-0" />
                  ) : (
                    <Copy className="w-3 h-3 shrink-0" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="min-w-0">
                <span className="text-[11px] text-[#737373] mr-2">
                  Webhook secret
                </span>
                <span className="text-[11px] font-mono text-[#A1A1AA]">
                  {copiedKey === "secret" ? "Copied" : maskedSecret}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const next = generateHexSecret();
                    setWebhookSecret(next);
                    localStorage.setItem("duhook_default_secret", next);
                    onNotify("Webhook secret regenerated");
                  }}
                  className="p-1.5 rounded-lg border border-white/[0.08] bg-black text-[#A1A1AA] hover:text-white transition-colors"
                  aria-label="Regenerate webhook secret"
                  title="Regenerate"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText("secret", webhookSecret, "Webhook secret")
                  }
                  className="p-1.5 rounded-lg border border-white/[0.08] bg-black text-[#A1A1AA] hover:text-white transition-colors"
                  aria-label="Copy webhook secret"
                  title="Copy"
                >
                  {copiedKey === "secret" ? (
                    <Check className="w-3 h-3 text-[#10B981]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Logs row */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#737373]">Lines</span>
              <div className="flex items-center rounded-lg border border-white/[0.08] bg-black p-0.5 text-[11px]">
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

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    "diag",
                    `user=${userEmail}\nbase_url=${CANONICAL_BASE_URL}\nentry=${defaultEntry}\nlog_lines=${logLines}`,
                    "Diagnostics"
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-black text-[11px] text-[#A1A1AA] hover:text-white transition-colors"
              >
                {copiedKey === "diag" ? (
                  <>
                    <Check className="w-3 h-3 text-[#10B981]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearDiagnostics();
                  onNotify("Local cache cleared");
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-black text-[11px] text-[#A1A1AA] hover:text-white transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            </div>
          </div>

          {/* Footer row */}
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.06] text-[11px] text-[#737373]">
            <div className="flex items-center gap-1.5">
              <Link
                href="/terms"
                onClick={onClose}
                className="no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
              >
                Terms
              </Link>
              <span>·</span>
              <Link
                href="/privacy"
                onClick={onClose}
                className="no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
              >
                Privacy
              </Link>
              <span>·</span>
              <a
                href="mailto:openmailon@gmail.com"
                className="no-underline hover:text-[#D4D4D4] hover:underline transition-colors"
              >
                Support
              </a>
            </div>
            <span className="text-[#52525B]">© {copyrightYear} Duhook</span>
          </div>

          {/* Bottom Log out action */}
          <div className="px-4 py-3">
            {!confirmLogout ? (
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-black hover:border-red-500/35 hover:bg-red-500/10 hover:text-red-300 focus:border-red-500/35 focus:bg-red-500/10 focus:text-red-300 active:border-red-500/35 active:bg-red-500/10 active:text-red-300 text-xs font-medium text-[#A1A1AA] transition-colors"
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
                  className="flex-1 h-9 rounded-xl border border-white/[0.08] bg-black hover:bg-[#141414] text-xs font-medium text-white transition-colors"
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
                  className="flex-1 h-9 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold text-xs transition-colors"
                >
                  {signingOut ? "Signing out..." : "Confirm log out"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
