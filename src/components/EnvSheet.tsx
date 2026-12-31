"use client";

import { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface EnvSheetProps {
  open: boolean;
  botId: string | null;
  botName?: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

function parseEnvText(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) out[key] = val;
  }
  return out;
}

export default function EnvSheet({
  open,
  botId,
  botName,
  onClose,
  onSaved,
}: EnvSheetProps) {
  const [repoUrl, setRepoUrl] = useState("");
  const [entryFile, setEntryFile] = useState("bot.py");
  const [envText, setEnvText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !botId) return;
    setError(null);
    try {
      const raw = localStorage.getItem(`duhook_bot_meta_${botId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          repo_url?: string;
          entry_file?: string;
          env_text?: string;
        };
        setRepoUrl(parsed.repo_url || "");
        setEntryFile(parsed.entry_file || "bot.py");
        setEnvText(parsed.env_text || "");
      } else {
        setRepoUrl("");
        setEntryFile(localStorage.getItem("duhook_default_entry") || "bot.py");
        setEnvText("");
      }
    } catch {
      // ignore malformed local cache
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, botId, saving, onClose]);

  if (!open || !botId) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim().startsWith("http")) {
      setError("Please enter the bot's GitHub repository URL.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const {
        data: { session },
      } = await getSupabaseBrowser().auth.getSession();

      const res = await fetch("/api/runner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({
          action: "deploy",
          supabase_bot_id: botId,
          repo_url: repoUrl.trim(),
          entry_file: entryFile.trim() || "bot.py",
          env_vars: parseEnvText(envText),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to restart bot");

      localStorage.setItem(
        `duhook_bot_meta_${botId}`,
        JSON.stringify({
          repo_url: repoUrl.trim(),
          entry_file: entryFile.trim() || "bot.py",
          env_text: envText,
        })
      );
      onSaved("Environment updated & bot restarted");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update env");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-3"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="animate-modal-in relative w-[calc(100%-24px)] max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-white/[0.09] bg-[#070707] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.14), rgba(52, 211, 153, 0.05) 35%, transparent 65%)",
          }}
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <div>
              <h2
                style={{ fontFamily: "var(--font-inter), sans-serif" }}
                className="text-sm font-semibold tracking-tight text-white"
              >
                Environment Variables {botName ? `· ${botName}` : ""}
              </h2>
              <p className="text-[11px] text-[#8E8E93] mt-0.5">
                Paste KEY=VALUE lines and restart your bot
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="p-2 -mr-1.5 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#8E8E93] hover:text-white hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
              aria-label="Close environment modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="px-4 py-3 space-y-3">
            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[11px] text-[#737373] mb-1">
                GitHub Repo URL
              </label>
              <input
                type="url"
                required
                disabled={saving}
                placeholder="https://github.com/username/telegram-bot"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                className="w-full h-9 rounded-lg border border-white/[0.11] bg-[#050505] px-3 text-xs text-white placeholder:text-zinc-500 truncate focus:outline-none focus:border-white/25 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#737373] mb-1">
                .env Variables (Bulk paste supported)
              </label>
              <textarea
                rows={5}
                disabled={saving}
                value={envText}
                onChange={(e) => setEnvText(e.target.value)}
                placeholder={"WEBHOOK_SECRET=my_secret\nAPI_ID=123456"}
                className="w-full rounded-lg border border-white/[0.11] bg-[#050505] px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25 disabled:opacity-50"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="text-[11px] text-[#737373] shrink-0">
                Entry File
              </label>
              <input
                type="text"
                disabled={saving}
                value={entryFile}
                onChange={(e) => setEntryFile(e.target.value)}
                className="w-40 h-8 rounded-lg border border-white/20 bg-[#050505] px-2.5 text-xs font-mono text-white text-right focus:outline-none focus:border-white/35 disabled:opacity-50"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="flex-1 h-10 rounded-xl border border-white/[0.08] bg-black hover:bg-[#141414] disabled:opacity-50 text-xs font-medium text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold text-xs transition-colors"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>Restarting...</span>
                  </>
                ) : (
                  "Save & Restart"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
