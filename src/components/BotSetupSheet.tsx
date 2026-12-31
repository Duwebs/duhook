"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Eye,
  EyeOff,
  Loader2,
  GitBranch,
  FileArchive,
  Upload,
  Lock,
  Search,
  ChevronDown,
  Check,
} from "lucide-react";

interface GitHubRepoItem {
  id: number;
  full_name: string;
  html_url: string;
  private: boolean;
  default_branch: string;
}
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface BotSetupSheetProps {
  open: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onCreated: (botName?: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BotSetupSheet({
  open,
  onClose,
  onCreated,
}: BotSetupSheetProps) {
  const [name, setName] = useState("");
  const [botToken, setBotToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [runnerMode, setRunnerMode] = useState<"github" | "zip">("github");
  const [repoUrl, setRepoUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [entryFile, setEntryFile] = useState("bot.py");
  const [envOpen, setEnvOpen] = useState(false);
  const [envText, setEnvText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ghConnected, setGhConnected] = useState(false);
  const [ghUsername, setGhUsername] = useState<string | null>(null);
  const [ghRepos, setGhRepos] = useState<GitHubRepoItem[]>([]);
  const [ghLoading, setGhLoading] = useState(false);
  const [ghQuery, setGhQuery] = useState("");
  const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepoItem | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!confirmDisconnect) return;
    const timer = setTimeout(() => setConfirmDisconnect(false), 5000);
    return () => clearTimeout(timer);
  }, [confirmDisconnect]);

  useEffect(() => {
    if (!open) {
      setConfirmDisconnect(false);
      return;
    }
    const savedEntry = localStorage.getItem("duhook_default_entry");
    if (savedEntry) setEntryFile(savedEntry);

    setGhLoading(true);
    fetch("/api/github/repos", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.connected) {
          setGhConnected(true);
          setGhUsername(data.username || null);
          setGhRepos(data.repos || []);
        } else {
          setGhConnected(false);
          setGhUsername(null);
          setGhRepos([]);
        }
      })
      .catch(() => null)
      .finally(() => setGhLoading(false));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  const handleConnectGitHub = async () => {
    localStorage.setItem("duhook_gh_connecting", "1");
    const redirectUrl =
      window.location.hostname === "localhost"
        ? `${window.location.origin}/dashboard`
        : "https://duhook.vercel.app/dashboard";
    await getSupabaseBrowser().auth.signInWithOAuth({
      provider: "github",
      options: {
        scopes: "repo",
        redirectTo: redirectUrl,
      },
    });
  };

  const handleDisconnectGitHub = async () => {
    setDisconnecting(true);
    setError(null);
    try {
      const res = await fetch("/api/github/disconnect", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to disconnect GitHub");
      }
      localStorage.removeItem("duhook_gh_connecting");
      setGhConnected(false);
      setGhUsername(null);
      setGhRepos([]);
      setSelectedRepo(null);
      setRepoDropdownOpen(false);
      setConfirmDisconnect(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to disconnect GitHub");
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSelectRepo = async (repo: GitHubRepoItem) => {
    setSelectedRepo(repo);
    setRepoUrl(repo.html_url);
    setRepoDropdownOpen(false);
    try {
      const res = await fetch(
        `/api/github/repos?check_entry=${encodeURIComponent(
          repo.full_name
        )}&branch=${encodeURIComponent(repo.default_branch)}`
      );
      const data = await res.json();
      if (data.suggested_entry) {
        setEntryFile(data.suggested_entry);
      }
    } catch {
      // keep existing entryFile
    }
  };

  const filteredRepos = ghRepos.filter((r) =>
    r.full_name.toLowerCase().includes(ghQuery.toLowerCase())
  );

  if (!open) return null;

  const makeHexSecret = () => {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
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
      setError(
        "Invalid Bot Token format. Expected format: 123456789:ABCdef..."
      );
      setSaving(false);
      return;
    }

    const parseEnvText = (raw: string): Record<string, string> => {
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
    };

    try {
      const envVars = parseEnvText(envText);
      let payload: Record<string, unknown>;
      if (runnerMode === "zip") {
        if (!zipFile) throw new Error("Please select a .zip file.");
        if (zipFile.size > 5 * 1024 * 1024) {
          throw new Error("ZIP archive must be 5 MB or smaller.");
        }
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
          env_vars: envVars,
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
          env_vars: envVars,
        };
      }

      const {
        data: { session },
      } = await getSupabaseBrowser().auth.getSession();

      const runnerRes = await fetch("/api/runner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify(payload),
      });
      const runnerData = await parseJsonSafe(runnerRes);
      if (!runnerRes.ok) {
        throw new Error(runnerData.error || "Runner deployment failed");
      }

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
          webhook_secret: makeHexSecret(),
          target_handler: "github_runner",
          source_type: runnerMode,
          repo_url: runnerMode === "github" ? repoUrl.trim() : "",
          branch: selectedRepo?.default_branch || "main",
          entry_file: entryFile.trim() || "bot.py",
          env_vars: envVars,
        }),
      });
      const botData = await parseJsonSafe(botRes);
      if (!botRes.ok) {
        throw new Error(
          botData.error ? `Database error: ${botData.error}` : "Failed to save bot"
        );
      }

      if (botData.bot?.id && runnerMode === "github") {
        localStorage.setItem(
          `duhook_bot_meta_${botData.bot.id}`,
          JSON.stringify({
            repo_url: repoUrl.trim(),
            entry_file: entryFile.trim() || "bot.py",
            env_text: envText,
          })
        );
      }

      setName("");
      setBotToken("");
      setRepoUrl("");
      setZipFile(null);
      setEnvText("");
      setEnvOpen(false);
      onCreated(trimmedName);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deploy failed");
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
        {/* Soft top-right radial emerald/mint corner glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.14), rgba(52, 211, 153, 0.05) 35%, transparent 65%)",
          }}
        />

        <div className="relative z-10">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <div>
              <h2
                style={{ fontFamily: "var(--font-inter), sans-serif" }}
                className="text-sm font-semibold tracking-tight text-white"
              >
                Connect Telegram bot
              </h2>
              <p className="text-[11px] text-[#8E8E93] mt-0.5">
                Deploy from GitHub or a ZIP archive
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="p-2 -mr-1.5 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#8E8E93] hover:text-white hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {error && (
              <div className="px-4 pt-3">
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              </div>
            )}

            {/* Identity Fields */}
            <div className="px-4 py-3 border-b border-white/[0.06] space-y-2.5">
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">
                  Bot Name
                </label>
                <input
                  type="text"
                  required
                  disabled={saving}
                  placeholder="e.g. SupportBot"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 rounded-lg border border-white/[0.11] bg-[#050505] px-3 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25 disabled:opacity-50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#737373] mb-1">
                  Bot Token (from @BotFather)
                </label>
                <div className="relative">
                  <input
                    type={showToken ? "text" : "password"}
                    required
                    disabled={saving}
                    placeholder="123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    className="w-full h-9 rounded-lg border border-white/[0.11] bg-[#050505] pl-3 pr-9 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25 disabled:opacity-50 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white transition-colors"
                    aria-label="Toggle token visibility"
                  >
                    {showToken ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[#737373]">
                  Never logged or shared. Revoke anytime via @BotFather.
                </p>
              </div>
            </div>

            {/* Stacked Vertical Source Cards */}
            <div className="px-4 py-3 border-b border-white/[0.06] space-y-2.5">
              {/* GitHub Repository Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!saving) setRunnerMode("github");
                }}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !saving) {
                    e.preventDefault();
                    setRunnerMode("github");
                  }
                }}
                className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                  runnerMode === "github"
                    ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                    : "border-white/[0.08] bg-black hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <GitBranch
                      className={`w-4 h-4 shrink-0 ${
                        runnerMode === "github"
                          ? "text-emerald-400/80"
                          : "text-[#8E8E93]"
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-white">
                        GitHub Repository
                      </div>
                      <div className="text-[11px] text-[#8E8E93] whitespace-nowrap">
                        {ghConnected && ghUsername
                          ? `Connected as @${ghUsername}`
                          : "From GitHub"}
                      </div>
                    </div>
                  </div>
                  {ghConnected ? (
                    confirmDisconnect ? (
                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={disconnecting}
                          onClick={handleDisconnectGitHub}
                          className="px-2 py-1 rounded-lg border border-red-500/30 bg-red-500/10 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50 transition-colors"
                        >
                          {disconnecting ? "..." : "Confirm disconnect"}
                        </button>
                        <button
                          type="button"
                          disabled={disconnecting}
                          onClick={() => setConfirmDisconnect(false)}
                          className="px-2 py-1 rounded-lg border border-white/[0.1] bg-black text-[11px] text-[#A1A1AA] hover:text-white transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDisconnect(true);
                        }}
                        className="text-[11px] text-[#8E8E93] hover:text-white shrink-0 transition-colors"
                      >
                        Disconnect
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={saving || ghLoading}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleConnectGitHub();
                      }}
                      className="px-2.5 py-1 rounded-lg border border-white/[0.12] bg-[#050505] hover:bg-[#141414] text-[11px] font-medium text-white shrink-0 transition-colors"
                    >
                      {ghLoading ? "..." : "Connect GitHub"}
                    </button>
                  )}
                </div>

                {runnerMode === "github" && (
                  <div
                    className="mt-2.5 space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {ghConnected && ghRepos.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setRepoDropdownOpen((v) => !v)}
                          className="w-full h-9 flex items-center justify-between gap-2 rounded-lg border border-white/[0.11] bg-[#050505] px-3 text-xs text-white hover:border-white/25 transition-colors"
                        >
                          <span className="truncate flex items-center gap-1.5">
                            {selectedRepo ? (
                              <>
                                {selectedRepo.private && (
                                  <Lock className="w-3 h-3 text-[#8E8E93] shrink-0" />
                                )}
                                <span className="truncate">
                                  {selectedRepo.full_name}
                                </span>
                                <span className="text-[10px] font-mono text-[#737373]">
                                  ({selectedRepo.default_branch})
                                </span>
                              </>
                            ) : (
                              <span className="text-[#A1A1AA]">
                                Select a repository...
                              </span>
                            )}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#71717A] shrink-0 transition-transform ${
                              repoDropdownOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        {repoDropdownOpen && (
                          <div className="mt-1.5 rounded-xl border border-white/[0.1] bg-[#0A0A0A] p-1.5 shadow-2xl space-y-1">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={ghQuery}
                                onChange={(e) => setGhQuery(e.target.value)}
                                placeholder="Search repositories..."
                                className="w-full h-8 rounded-lg border border-white/[0.08] bg-black pl-8 pr-2.5 text-xs text-white placeholder:text-[#52525B] focus:outline-none"
                              />
                            </div>
                            <div className="max-h-36 overflow-y-auto space-y-0.5">
                              {filteredRepos.length === 0 ? (
                                <div className="py-2 text-center text-[11px] text-[#737373]">
                                  No matching repositories
                                </div>
                              ) : (
                                filteredRepos.map((repo) => {
                                  const isSel = selectedRepo?.id === repo.id;
                                  return (
                                    <button
                                      key={repo.id}
                                      type="button"
                                      onClick={() => handleSelectRepo(repo)}
                                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                                        isSel
                                          ? "bg-[#1C1C1C] text-white"
                                          : "text-[#A1A1AA] hover:bg-[#141414] hover:text-white"
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-1.5 truncate">
                                        {repo.private && (
                                          <Lock className="w-3 h-3 text-[#737373] shrink-0" />
                                        )}
                                        <span className="truncate">
                                          {repo.full_name}
                                        </span>
                                      </span>
                                      <span className="inline-flex items-center gap-1.5 shrink-0">
                                        <span className="text-[10px] font-mono text-[#737373]">
                                          {repo.default_branch}
                                        </span>
                                        {isSel && (
                                          <Check className="w-3 h-3 text-[#10B981]" />
                                        )}
                                      </span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <input
                      type="url"
                      required
                      disabled={saving}
                      placeholder="https://github.com/username/telegram-bot"
                      value={repoUrl}
                      onChange={(e) => {
                        setRepoUrl(e.target.value);
                        setSelectedRepo(null);
                      }}
                      className="w-full h-9 rounded-lg border border-white/[0.11] bg-[#050505] px-3 text-xs text-white placeholder:text-zinc-500 truncate focus:outline-none focus:border-emerald-500/40 disabled:opacity-50 transition-colors"
                    />
                  </div>
                )}
              </div>

              {/* Upload ZIP Archive Card */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!saving) setRunnerMode("zip");
                }}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !saving) {
                    e.preventDefault();
                    setRunnerMode("zip");
                  }
                }}
                className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                  runnerMode === "zip"
                    ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                    : "border-white/[0.08] bg-black hover:border-white/20"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileArchive
                    className={`w-4 h-4 shrink-0 ${
                      runnerMode === "zip"
                        ? "text-emerald-400/80"
                        : "text-[#8E8E93]"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white">
                      Upload ZIP Archive
                    </div>
                    <div className="text-[11px] text-[#8E8E93]">
                      Deploy directly from a .zip bundle
                    </div>
                  </div>
                </div>

                {runnerMode === "zip" && (
                  <div
                    className="mt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".zip"
                      disabled={saving}
                      onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full min-h-[40px] flex items-center justify-between gap-2 rounded-lg border border-dashed border-white/[0.16] bg-black hover:border-white/30 px-3 py-2 text-xs transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 truncate text-zinc-200">
                        <Upload className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                        <span className="truncate">
                          {zipFile ? zipFile.name : "Select .zip archive"}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono text-[#8E8E93] shrink-0">
                        {zipFile ? formatFileSize(zipFile.size) : "Browse"}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Entry File + Optional Env Vars + Footer Actions */}
            <div className="px-4 py-3 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label className="text-[11px] text-[#737373] shrink-0">
                  Entry File
                </label>
                <input
                  type="text"
                  disabled={saving}
                  placeholder="bot.py"
                  value={entryFile}
                  onChange={(e) => setEntryFile(e.target.value)}
                  className="w-40 h-8 rounded-lg border border-white/20 bg-[#050505] px-2.5 text-xs font-mono text-white placeholder:text-zinc-500 text-right focus:outline-none focus:border-white/35 disabled:opacity-50 transition-colors"
                />
              </div>

              <div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEnvOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-[11px] text-[#8E8E93] hover:text-white py-1 transition-colors"
                >
                  <span>
                    Environment Variables{" "}
                    <span className="text-[#52525B]">(optional .env)</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      envOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {envOpen && (
                  <textarea
                    rows={3}
                    disabled={saving}
                    value={envText}
                    onChange={(e) => setEnvText(e.target.value)}
                    placeholder={"WEBHOOK_SECRET=my_secret\nAPI_ID=123456"}
                    className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#050505] px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/30 disabled:opacity-50 transition-colors"
                  />
                )}
              </div>

              <div className="flex gap-2.5">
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
                      <span>Saving...</span>
                    </>
                  ) : (
                    "Save Bot"
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
