"use client";

import { useState } from "react";
import { X, KeyRound, RefreshCw, Eye, EyeOff, ChevronDown, Check, Loader2 } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface BotSetupSheetProps {
  open: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onCreated: (botName?: string) => void;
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
  const [handlerOpen, setHandlerOpen] = useState(false);
  const [runnerMode, setRunnerMode] = useState<"github" | "zip">("github");
  const [repoUrl, setRepoUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [entryFile, setEntryFile] = useState("bot.py");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handlerOptions = [
    { value: "default", label: "Default (/start, /help, /status)" },
    ...(isAdmin
      ? [
          { value: "tempmail", label: "TempMailBot Handler" },
          { value: "arguearena", label: "ArgueArenaBot Handler" },
        ]
      : []),
    { value: "python_webhook", label: "Python Webhook (/api/webhook)" },
    { value: "github_runner", label: "Custom Bot (GitHub / ZIP Runner)" },
  ];

  const activeHandlerLabel =
    handlerOptions.find((o) => o.value === targetHandler)?.label ||
    handlerOptions[0].label;

  const makeHexSecret = () => {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  };

  const generateSecret = () => {
    navigator.vibrate?.(10);
    setSecretToken(makeHexSecret());
  };

  const parseJsonSafe = async (res: Response) => {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(text.slice(0, 180) || `Request failed (${res.status})`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    navigator.vibrate?.(12);
    setSaving(true);
    setError(null);

    const trimmedName = name.trim();
    const trimmedToken = botToken.trim();

    if (!trimmedToken.includes(":")) {
      setError("Invalid Bot Token format. Expected format: 123456789:ABCdef...");
      setSaving(false);
      return;
    }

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
            bot_token: trimmedToken,
            entry_file: entryFile.trim() || "bot.py",
          };
        } else {
          if (!repoUrl.trim().startsWith("http")) {
            throw new Error("Please enter a valid GitHub repository URL.");
          }
          payload = {
            action: "deploy",
            repo_url: repoUrl.trim(),
            bot_token: trimmedToken,
            entry_file: entryFile.trim() || "bot.py",
          };
        }

        const runnerRes = await fetch("/api/runner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const runnerData = await parseJsonSafe(runnerRes);
        if (!runnerRes.ok) {
          throw new Error(runnerData.error || "Runner deployment failed");
        }

        // Persist bot card in Supabase so it appears in the dashboard list
        const {
          data: { session },
        } = await getSupabaseBrowser().auth.getSession();
        const botRes = await fetch("/api/bots", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(session?.access_token
              ? { Authorization: `Bearer ${session.access_token}` }
              : {}),
          },
          body: JSON.stringify({
            name: trimmedName,
            bot_token: trimmedToken,
            webhook_secret: secretToken.trim() || makeHexSecret(),
            target_handler: "github_runner",
          }),
        });
        const botData = await parseJsonSafe(botRes);
        if (!botRes.ok) {
          throw new Error(
            botData.error ? `Database error: ${botData.error}` : "Failed to save bot"
          );
        }

        setName("");
        setBotToken("");
        setSecretToken("");
        setRepoUrl("");
        setZipFile(null);
        setTargetHandler("default");
        onCreated(trimmedName);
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
          name: trimmedName,
          bot_token: trimmedToken,
          webhook_secret: secretToken.trim() || makeHexSecret(),
          target_handler: targetHandler,
        }),
      });

      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error ? `Database error: ${data.error}` : "Failed to save bot");
      }

      setName("");
      setBotToken("");
      setSecretToken("");
      setTargetHandler("default");
      onCreated(trimmedName);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save bot");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="animate-sheet-up w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 shadow-2xl">
        <div className="flex items-start justify-between pb-4 border-b border-[#1F1F1F]">
          <div>
            <h2
              style={{ fontFamily: "var(--font-inter), sans-serif" }}
              className="text-lg font-semibold tracking-tight text-white"
            >
              Connect Telegram bot
            </h2>
            <p className="text-xs text-[#8E8E93] mt-0.5">
              Serverless webhook or custom 24/7 runner
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-1 rounded-xl text-[#8E8E93] hover:text-white hover:bg-[#141414] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Bot Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. TempMailBot"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Bot Token (from @BotFather)
            </label>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                required
                placeholder="123456789:ABCdef..."
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 pr-10 text-sm font-mono text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white transition-colors"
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

          {targetHandler !== "github_runner" && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#A1A1AA]">
                  Webhook Secret Token
                </label>
                <button
                  type="button"
                  onClick={generateSecret}
                  className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] hover:text-white transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate
                </button>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="X-Telegram-Bot-Api-Secret-Token"
                  value={secretToken}
                  onChange={(e) => setSecretToken(e.target.value)}
                  className="w-full rounded-xl border border-[#1F1F1F] bg-black pl-10 pr-3.5 py-2.5 text-xs font-mono text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
                />
              </div>
            </div>
          )}

          {/* Custom Mobile-Friendly Select */}
          <div className="relative">
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Target Handler
            </label>
            <button
              type="button"
              onClick={() => setHandlerOpen((v) => !v)}
              className="w-full flex items-center justify-between rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-white hover:border-[#2E2E32] transition-colors text-left"
            >
              <span className="truncate">{activeHandlerLabel}</span>
              <ChevronDown
                className={`w-4 h-4 text-[#71717A] shrink-0 transition-transform duration-150 ${
                  handlerOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {handlerOpen && (
              <div className="mt-1.5 rounded-xl border border-[#1F1F1F] bg-[#0A0A0A] p-1.5 shadow-2xl space-y-0.5 transition-opacity duration-150">
                {handlerOptions.map((opt) => {
                  const selected = opt.value === targetHandler;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setTargetHandler(opt.value);
                        setHandlerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs text-left transition-colors ${
                        selected
                          ? "bg-[#1C1C1C] text-white font-medium"
                          : "text-[#A1A1AA] hover:bg-[#141414] hover:text-white"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {targetHandler === "github_runner" && (
            <div className="space-y-3.5 pt-1">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#141414] border border-[#1F1F1F]">
                <button
                  type="button"
                  onClick={() => setRunnerMode("github")}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                    runnerMode === "github"
                      ? "bg-[#262626] text-white"
                      : "text-[#8E8E93] hover:text-white"
                  }`}
                >
                  GitHub URL
                </button>
                <button
                  type="button"
                  onClick={() => setRunnerMode("zip")}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                    runnerMode === "zip"
                      ? "bg-[#262626] text-white"
                      : "text-[#8E8E93] hover:text-white"
                  }`}
                >
                  Upload ZIP
                </button>
              </div>

              {runnerMode === "github" ? (
                <div>
                  <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                    GitHub Repo URL
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://github.com/username/my-telegram-bot"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                    Bot Code (.zip)
                  </label>
                  <input
                    type="file"
                    accept=".zip"
                    required
                    onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                    className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3 py-2 text-xs text-[#A1A1AA] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#262626] file:text-white file:font-medium hover:file:bg-[#323232]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Entry File
                </label>
                <input
                  type="text"
                  value={entryFile}
                  onChange={(e) => setEntryFile(e.target.value)}
                  className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-[#3F3F46] transition-colors"
                />
              </div>
            </div>
          )}

          <div className="pt-3 flex gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="flex-1 h-10 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] disabled:opacity-50 text-sm font-medium text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold text-sm transition-colors"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>Saving...</span>
                </>
              ) : (
                "Save Bot"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
