"use client";

import { useState } from "react";
import { X, KeyRound, RefreshCw, Eye, EyeOff } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface BotSetupSheetProps {
  open: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function BotSetupSheet({
  open,
  isAdmin = false,
  onClose,
  onCreated,
}: BotSetupSheetProps) {
  const [name, setName] = useState("");
  const [botToken, setBotToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [secretToken, setSecretToken] = useState("");
  const [targetHandler, setTargetHandler] = useState("default");
  const [runnerMode, setRunnerMode] = useState<"github" | "zip">("github");
  const [repoUrl, setRepoUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [entryFile, setEntryFile] = useState("bot.py");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const generateSecret = () => {
    navigator.vibrate?.(10);
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      ""
    );
    setSecretToken(hex);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    navigator.vibrate?.(12);
    setSaving(true);
    setError(null);

    if (targetHandler === "github_runner") {
      try {
        let payload: Record<string, string>;
        if (runnerMode === "zip") {
          if (!zipFile) throw new Error("Please select a .zip file");
          const buf = await zipFile.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let binary = "";
          for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          payload = {
            action: "deploy_zip",
            zip_base64: btoa(binary),
            bot_token: botToken.trim(),
            entry_file: entryFile.trim() || "bot.py",
          };
        } else {
          payload = {
            action: "deploy",
            repo_url: repoUrl.trim(),
            bot_token: botToken.trim(),
            entry_file: entryFile.trim() || "bot.py",
          };
        }

        const res = await fetch("/api/runner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Deploy failed");
        onCreated();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Deploy failed");
      } finally {
        setSaving(false);
      }
      return;
    }

    try {
      const {
        data: { session },
      } = await getSupabaseBrowser().auth.getSession();
      const res = await fetch("/api/bots", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({
          name,
          bot_token: botToken,
          webhook_secret: secretToken,
          target_handler: targetHandler,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save bot");
      }

      setName("");
      setBotToken("");
      setSecretToken("");
      setTargetHandler("default");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save bot");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="animate-sheet-up w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-zinc-200 dark:border-[#222222] bg-white dark:bg-[#0a0a0a] p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-[#222222]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide uppercase">
              Connect Telegram Bot
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Zero-cost Vercel serverless webhook runtime
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#161616]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400 font-mono">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Bot Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. TempMailBot"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Bot Token (from @BotFather)
            </label>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                required
                placeholder="123456789:ABCdef..."
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black px-3 py-2.5 pr-10 text-sm font-mono focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                aria-label="Toggle token visibility"
              >
                {showToken ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Webhook Secret Token
              </label>
              <button
                type="button"
                onClick={generateSecret}
                className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:text-emerald-400 font-medium"
              >
                <RefreshCw className="w-3 h-3" />
                Generate
              </button>
            </div>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                placeholder="X-Telegram-Bot-Api-Secret-Token"
                value={secretToken}
                onChange={(e) => setSecretToken(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black pl-9 pr-3 py-2.5 text-xs font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Target Handler
            </label>
            <select
              value={targetHandler}
              onChange={(e) => setTargetHandler(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            >
              <option value="default">Default (/start, /help, /status)</option>
              {isAdmin && (
                <>
                  <option value="tempmail">TempMailBot Handler</option>
                  <option value="arguearena">ArgueArenaBot Handler</option>
                </>
              )}
              <option value="python_webhook">Python Webhook (/api/webhook)</option>
              <option value="github_runner">Custom Bot (GitHub / ZIP Runner)</option>
            </select>
          </div>

          {targetHandler === "github_runner" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-[#222222]">
                <button
                  type="button"
                  onClick={() => setRunnerMode("github")}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    runnerMode === "github"
                      ? "bg-emerald-500 text-black"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  GitHub URL
                </button>
                <button
                  type="button"
                  onClick={() => setRunnerMode("zip")}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    runnerMode === "zip"
                      ? "bg-emerald-500 text-black"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Upload ZIP
                </button>
              </div>

              {runnerMode === "github" ? (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    GitHub Repo URL
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://github.com/username/my-telegram-bot"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Bot Code (.zip)
                  </label>
                  <input
                    type="file"
                    accept=".zip"
                    required
                    onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                    className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black px-3 py-2 text-xs file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-emerald-500 file:text-black file:font-semibold"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Entry File
                </label>
                <input
                  type="text"
                  value={entryFile}
                  onChange={(e) => setEntryFile(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-zinc-50 dark:bg-black px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-zinc-300 dark:border-[#222222] py-2.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-[#161616]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold py-2.5 text-sm transition-colors"
            >
              {saving ? "Saving..." : "Save Bot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
