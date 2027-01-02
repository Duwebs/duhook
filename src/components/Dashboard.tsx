"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Plus,
  Activity,
  Webhook,
  Trash2,
  Terminal,
  RefreshCw,
  SlidersHorizontal,
  Copy,
  Check,
  Heart,
  X,
  MoreHorizontal,
  PauseCircle,
  KeyRound,
} from "lucide-react";
import BotSetupSheet from "./BotSetupSheet";
import LogsSheet from "./LogsSheet";
import AuthScreen from "./AuthScreen";
import DuhookMark from "./DuhookMark";
import DuhookLoader from "./DuhookLoader";
import SettingsSheet from "./SettingsSheet";
import EnvSheet from "./EnvSheet";
import VersionBadge from "./VersionBadge";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { connectGitHubOAuth } from "@/lib/github-oauth";
import type { BotStatus } from "@/lib/supabase";

interface BotItem {
  id: string;
  name: string;
  bot_token_masked: string;
  target_handler: string;
  status: BotStatus;
  last_ping_at: string | null;
  last_error: string | null;
  updates_today: number;
  source_type?: "github" | "zip";
  repo_url?: string;
  branch?: string;
  entry_file?: string;
  env_masked?: Record<string, string>;
  secret_keys?: string[];
  git_branch?: string | null;
  auto_deploy?: boolean;
  deployments_paused?: boolean;
  latest_push_skipped?: boolean;
}

interface WebhookCheckResult {
  pending_update_count?: number;
  last_error_message?: string;
  url?: string;
}

interface DashboardProps {
  copyrightYear?: string;
}

export default function Dashboard({
  copyrightYear = "2026",
}: DashboardProps) {
  const [authChecked, setAuthChecked] = useState(false);
  const [hydrationDone, setHydrationDone] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [bots, setBots] = useState<BotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [logsTarget, setLogsTarget] = useState<{
    open: boolean;
    botId: string | null;
    botName?: string;
    targetHandler?: string;
  }>({ open: false, botId: null });
  const [envTarget, setEnvTarget] = useState<{
    open: boolean;
    botId: string | null;
    botName?: string;
    sourceType?: "github" | "zip";
    repoUrl?: string;
    entryFile?: string;
    envMasked?: Record<string, string>;
    secretKeys?: string[];
  }>({ open: false, botId: null });
  const [busyBotId, setBusyBotId] = useState<string | null>(null);
  const [confirmDisconnectBranchId, setConfirmDisconnectBranchId] = useState<
    string | null
  >(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ghConnected, setGhConnected] = useState(false);
  const [statusMap, setStatusMap] = useState<Record<string, WebhookCheckResult>>(
    {}
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportCoin, setSupportCoin] = useState<"usdt" | "ltc">("usdt");
  const [supportCopied, setSupportCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const {
      data: { session },
    } = await getSupabaseBrowser().auth.getSession();
    return session?.access_token
      ? { Authorization: `Bearer ${session.access_token}` }
      : {};
  };

  const fetchBots = async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/bots", { headers, cache: "no-store" });
      const data = await res.json();
      setBots(data.bots ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    const init = async () => {
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, "")
      );
      const idToken = hashParams.get("google_id_token");
      if (idToken) {
        window.history.replaceState(null, "", window.location.pathname);
        await supabase.auth.signInWithIdToken({
          provider: "google",
          token: idToken,
        });
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.provider_token && session?.access_token) {
        const isExplicitConnect =
          localStorage.getItem("duhook_gh_connecting") === "1";
        if (isExplicitConnect) {
          localStorage.removeItem("duhook_gh_connecting");
        }
        await fetch("/api/github/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            provider_token: session.provider_token,
            explicit: isExplicitConnect,
          }),
        }).catch(() => null);
      }

      setUserEmail(session?.user?.email ?? null);
      setAuthChecked(true);
      if (session) {
        fetchBots();
        fetch("/api/github/session", { cache: "no-store" })
          .then((r) => r.json())
          .then((d) => setGhConnected(Boolean(d.connected)))
          .catch(() => null);
      } else {
        setLoading(false);
      }
    };
    init();
  }, []);

  const updateDeployConfig = async (
    botId: string,
    payload: {
      git_branch?: string | null;
      auto_deploy?: boolean;
      deployments_paused?: boolean;
    },
    toastMsg: string
  ) => {
    navigator.vibrate?.(10);
    setBusyBotId(botId);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/bots/${botId}/deploy-config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      showToast(toastMsg);
      await fetchBots();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyBotId(null);
    }
  };

  const handleWebhookAction = async (
    botId: string,
    action: "set_webhook" | "delete_webhook"
  ) => {
    navigator.vibrate?.(12);
    setOpenMenuId(null);
    setBusyBotId(botId);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/bots/${botId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      showToast(
        action === "set_webhook"
          ? "Webhook activated on Telegram"
          : "Webhook deleted (bot paused)"
      );
      await fetchBots();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyBotId(null);
    }
  };

  const handleDeleteBot = async (botId: string) => {
    setOpenMenuId(null);
    setBusyBotId(botId);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/bots/${botId}/status`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      showToast("Bot deleted");
      await fetchBots();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyBotId(null);
    }
  };

  const handleCheckStatus = async (botId: string) => {
    navigator.vibrate?.(10);
    setBusyBotId(botId);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/bots/${botId}/status`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status check failed");
      const info = data.telegram?.result ?? {};
      setStatusMap((prev) => ({ ...prev, [botId]: info }));
      showToast(
        `Pending updates: ${info.pending_update_count ?? 0}${
          info.last_error_message ? ` · Error: ${info.last_error_message}` : ""
        }`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Check failed");
    } finally {
      setBusyBotId(null);
    }
  };

  const handleSignOut = async () => {
    navigator.vibrate?.(8);
    await getSupabaseBrowser().auth.signOut();
    setUserEmail(null);
    setBots([]);
  };

  const copyWebhookUrl = async (botId: string) => {
    navigator.vibrate?.(8);
    const url = `${window.location.origin}/api/webhook/${botId}`;
    await navigator.clipboard?.writeText(url);
    setCopiedId(botId);
    showToast("Webhook URL copied");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const statusPill = (status: BotStatus) => {
    if (status === "ACTIVE") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1F1F] bg-[#141414] px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
          Active
        </span>
      );
    }
    if (status === "ERROR") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-medium text-red-300">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
          Error
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1F1F] bg-[#141414] px-2.5 py-0.5 text-[11px] font-medium text-[#8E8E93]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#52525B]" />
        Paused
      </span>
    );
  };

  if (!authChecked || !hydrationDone) {
    return (
      <DuhookLoader
        active={!authChecked}
        onDone={() => setHydrationDone(true)}
      />
    );
  }

  if (!userEmail) {
    return (
      <AuthScreen
        onAuthenticated={() => {
          getSupabaseBrowser()
            .auth.getSession()
            .then(({ data: { session } }) => {
              setUserEmail(session?.user?.email ?? null);
              fetchBots();
            });
        }}
      />
    );
  }

  const totalUpdatesToday = bots.reduce((sum, b) => sum + b.updates_today, 0);
  const activeCount = bots.filter((b) => b.status === "ACTIVE").length;

  return (
    <div className="min-h-dvh bg-black text-white pb-24 relative overflow-x-hidden">
      {/* Subtle top-anchored radial emerald wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] z-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 35% at 50% 0%, rgba(16, 185, 129, 0.12), rgba(52, 211, 153, 0.04) 45%, transparent 75%)",
        }}
      />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-black/80 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <DuhookMark size={28} />
              <h1
                style={{ fontFamily: "var(--font-instrument-serif), serif" }}
                className="text-2xl font-normal tracking-tight text-white"
              >
                Duhook
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setLogsTarget({ open: true, botId: null, botName: "All Bots" })
              }
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] px-3 py-2 text-xs font-medium text-white transition-colors"
              aria-label="View all logs"
            >
              <Terminal className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span className="hidden sm:inline">Logs</span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.vibrate?.(10);
                setSetupOpen(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold px-3.5 py-2 text-xs whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bot
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] p-2 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] text-[#A1A1AA] hover:text-white transition-colors"
              aria-label="Settings"
              title="Settings"
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/[0.09] bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-4">
            <div className="text-[11px] text-[#8E8E93] whitespace-nowrap">Active Bots</div>
            <div className="h-7 flex items-center text-lg font-semibold mt-1 text-white">
              {activeCount} <span className="text-[#52525B] font-normal ml-1">/ {bots.length}</span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.09] bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-4">
            <div className="text-[11px] text-[#8E8E93] whitespace-nowrap">Updates</div>
            <div className="h-7 flex items-center text-lg font-semibold mt-1 text-white">
              {totalUpdatesToday}
            </div>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.14), rgba(52, 211, 153, 0.05) 35%, transparent 65%)",
              }}
            />
            <div className="relative z-10 text-[11px] text-[#8E8E93] whitespace-nowrap">Runtime</div>
            <div className="relative z-10 h-7 flex items-center gap-1.5 text-xs font-medium text-zinc-200 mt-1 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              Operational
            </div>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-[#262626] bg-[#141414] px-4 py-2.5 text-xs text-zinc-200 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-[#8E8E93] gap-2 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Loading bots...
          </div>
        ) : bots.length === 0 ? (
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-7 sm:p-8 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.10), transparent 65%)",
              }}
            />
            <div className="relative z-10 max-w-md mx-auto">
              <h2
                style={{ fontFamily: "var(--font-instrument-serif), serif" }}
                className="text-2xl sm:text-3xl font-normal tracking-tight text-white"
              >
                Deploy your first bot
              </h2>
              <p className="mt-2 text-xs text-[#8E8E93] leading-relaxed">
                Connect a GitHub repo, upload a ZIP bundle, or register a
                BotFather webhook.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.vibrate?.(10);
                    setSetupOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold px-4 text-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Bot
                </button>

                {ghConnected ? (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.vibrate?.(10);
                      setSetupOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-white/[0.11] bg-black hover:bg-[#141414] text-white font-medium px-4 text-xs transition-colors"
                  >
                    Select Repository
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={connectGitHubOAuth}
                    className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-white/[0.11] bg-black hover:bg-[#141414] text-white font-medium px-4 text-xs transition-colors"
                  >
                    Connect GitHub
                  </button>
                )}
              </div>

              <p className="mt-5 text-[11px] font-mono text-[#737373] whitespace-nowrap">
                Zero polling · Secret-header verified
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bots.map((bot) => {
              const isBusy = busyBotId === bot.id;
              const checkInfo = statusMap[bot.id];
              const menuOpen = openMenuId === bot.id;

              return (
                <div
                  key={bot.id}
                  className={`rounded-2xl border bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-5 flex flex-col justify-between gap-4 relative ${
                    bot.status === "PAUSED"
                      ? "border-amber-500/20"
                      : bot.status === "ERROR"
                      ? "border-red-500/20"
                      : "border-emerald-500/20"
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
                    style={{
                      background:
                        bot.status === "PAUSED"
                          ? "radial-gradient(circle at 85% 0%, rgba(245, 158, 11, 0.08), transparent 60%)"
                          : bot.status === "ERROR"
                          ? "radial-gradient(circle at 85% 0%, rgba(239, 68, 68, 0.1), transparent 60%)"
                          : "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.14), rgba(52, 211, 153, 0.05) 35%, transparent 65%)",
                    }}
                  />
                  <div className="relative z-10 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2
                          style={{ fontFamily: "var(--font-inter), sans-serif" }}
                          className="text-base font-semibold tracking-tight text-white truncate"
                        >
                          {bot.name}
                        </h2>
                        <p className="text-xs font-mono text-[#71717A] mt-0.5 truncate">
                          {bot.bot_token_masked} ·{" "}
                          {bot.git_branch
                            ? `${bot.git_branch} · ${
                                bot.auto_deploy === false ? "auto-off" : "auto-on"
                              }`
                            : "detached"}
                        </p>
                      </div>
                      {statusPill(bot.status)}
                    </div>

                    {/* Clean inline stats */}
                    <div className="text-xs text-[#8E8E93] flex items-center gap-1.5 flex-wrap">
                      <span>{bot.updates_today} updates today</span>
                      <span className="text-[#3F3F46]">·</span>
                      <span>
                        Last ping{" "}
                        <span className="font-mono text-[#A1A1AA]">
                          {bot.last_ping_at
                            ? new Date(bot.last_ping_at).toLocaleTimeString()
                            : "Never"}
                        </span>
                      </span>
                    </div>

                    {/* Compact single-line webhook URL pill */}
                    <button
                      type="button"
                      onClick={() => copyWebhookUrl(bot.id)}
                      className="w-full min-h-[40px] flex items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#050505] px-3 py-2 text-[11px] font-mono text-[#8E8E93] hover:text-white hover:border-white/20 transition-colors"
                    >
                      <span className="truncate">
                        {copiedId === bot.id
                          ? "Copied webhook URL"
                          : `/api/webhook/${bot.id}`}
                      </span>
                      {copiedId === bot.id ? (
                        <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>

                    {checkInfo && (
                      <div className="rounded-xl border border-[#1F1F1F] bg-black px-3 py-2 text-[11px] font-mono text-[#A1A1AA] space-y-1">
                        <div>
                          Pending:{" "}
                          <span className="text-white">
                            {checkInfo.pending_update_count ?? 0}
                          </span>
                        </div>
                        {checkInfo.last_error_message && (
                          <div className="text-red-400 truncate">
                            Error: {checkInfo.last_error_message}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Single-row card actions: Logs, Check, and ⋯ overflow */}
                  <div className="relative z-10 flex items-center gap-2 pt-3 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(8);
                        setLogsTarget({
                          open: true,
                          botId: bot.id,
                          botName: bot.name,
                          targetHandler: bot.target_handler,
                        });
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] py-2 text-xs font-medium text-white transition-colors"
                    >
                      <Terminal className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      Logs
                      {bot.latest_push_skipped && (
                        <span className="ml-0.5 rounded px-1.5 py-0.5 text-[9px] font-mono border border-amber-500/30 bg-amber-500/10 text-amber-400">
                          Skipped
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCheckStatus(bot.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] py-2 text-xs font-medium text-white disabled:opacity-50 transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      Check
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setOpenMenuId(menuOpen ? null : bot.id)
                        }
                        className="inline-flex items-center justify-center rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] p-2 text-[#A1A1AA] hover:text-white disabled:opacity-50 transition-colors"
                        aria-label="More actions"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <BotSetupSheet
        open={setupOpen}
        isAdmin={
          Boolean(process.env.NEXT_PUBLIC_ADMIN_EMAIL) &&
          userEmail === process.env.NEXT_PUBLIC_ADMIN_EMAIL
        }
        onClose={() => setSetupOpen(false)}
        onCreated={(botName) => {
          fetchBots();
          if (botName) {
            showToast(`${botName} connected successfully`);
          }
        }}
      />

      <LogsSheet
        open={logsTarget.open}
        botId={logsTarget.botId}
        botName={logsTarget.botName}
        targetHandler={logsTarget.targetHandler}
        onClose={() => setLogsTarget({ open: false, botId: null })}
      />

      {/* Top-level Bot Actions Modal (no card stacking-context bleed or clipping) */}
      {(() => {
        const activeMenuBot = openMenuId
          ? bots.find((b) => b.id === openMenuId)
          : null;
        if (!activeMenuBot) return null;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setOpenMenuId(null)}
          >
            <div
              className={`relative overflow-hidden w-full max-w-xs max-h-[80vh] overflow-y-auto rounded-2xl border bg-[#0A0A0A] p-3.5 shadow-2xl space-y-2 ${
                activeMenuBot.status === "PAUSED"
                  ? "border-amber-500/20"
                  : activeMenuBot.status === "ERROR"
                  ? "border-red-500/20"
                  : "border-emerald-500/20"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    activeMenuBot.status === "PAUSED"
                      ? "radial-gradient(circle at 85% 0%, rgba(245, 158, 11, 0.08), transparent 60%)"
                      : activeMenuBot.status === "ERROR"
                      ? "radial-gradient(circle at 85% 0%, rgba(239, 68, 68, 0.1), transparent 60%)"
                      : "radial-gradient(circle at 85% 0%, rgba(16, 185, 129, 0.14), rgba(52, 211, 153, 0.05) 35%, transparent 65%)",
                }}
              />
              <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                <span className="text-sm font-semibold text-white truncate">
                  {activeMenuBot.name}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenMenuId(null)}
                  className="p-1 rounded-lg text-[#8E8E93] hover:text-white hover:bg-[#141414]"
                  aria-label="Close actions menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Branch connected to production */}
              <div className="rounded-xl border border-white/[0.08] bg-black p-3 space-y-2.5">
                <div className="text-[10px] font-mono uppercase tracking-wide text-[#737373]">
                  Branch connected to production
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={activeMenuBot.git_branch ?? ""}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      updateDeployConfig(
                        activeMenuBot.id,
                        { git_branch: val },
                        val ? `Branch set to ${val}` : "Branch disconnected"
                      );
                    }}
                    className="flex-1 rounded-lg border border-white/[0.1] bg-[#0A0A0A] px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none"
                  >
                    <option value="">Detached</option>
                    <option value="main">main</option>
                    <option value="master">master</option>
                    <option value="production">production</option>
                  </select>
                  {activeMenuBot.git_branch && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDisconnectBranchId !== activeMenuBot.id) {
                          setConfirmDisconnectBranchId(activeMenuBot.id);
                          setTimeout(
                            () =>
                              setConfirmDisconnectBranchId((c) =>
                                c === activeMenuBot.id ? null : c
                              ),
                            3000
                          );
                          return;
                        }
                        setConfirmDisconnectBranchId(null);
                        updateDeployConfig(
                          activeMenuBot.id,
                          { git_branch: null },
                          "Branch disconnected"
                        );
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-mono border transition-colors ${
                        confirmDisconnectBranchId === activeMenuBot.id
                          ? "border-red-500/40 bg-red-500/15 text-red-400"
                          : "border-white/[0.1] text-[#A1A1AA] hover:text-white"
                      }`}
                    >
                      {confirmDisconnectBranchId === activeMenuBot.id
                        ? "Confirm?"
                        : "Disconnect"}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                  <span className="text-xs text-[#A1A1AA]">
                    Auto-Deploy on Push
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateDeployConfig(
                        activeMenuBot.id,
                        { auto_deploy: activeMenuBot.auto_deploy === false },
                        activeMenuBot.auto_deploy === false
                          ? "Auto-Deploy enabled"
                          : "Auto-Deploy disabled"
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                      activeMenuBot.auto_deploy !== false
                        ? "border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-300"
                        : "border-amber-500/25 bg-amber-500/[0.06] text-amber-300"
                    }`}
                  >
                    {activeMenuBot.auto_deploy !== false
                      ? "Enabled"
                      : "Disabled"}
                  </button>
                </div>
              </div>

              <div className="space-y-1 pt-1">
                {activeMenuBot.target_handler === "github_runner" ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        setOpenMenuId(null);
                        navigator.vibrate?.(12);
                        setBusyBotId(activeMenuBot.id);
                        try {
                          const headers = await getAuthHeaders();
                          const res = await fetch("/api/runner", {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                              ...headers,
                            },
                            body: JSON.stringify({
                              supabase_bot_id: activeMenuBot.id,
                              action: "restart",
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            throw new Error(data.error || "Restart failed");
                          }
                          showToast(`${activeMenuBot.name} restarted`);
                          await fetchBots();
                        } catch (err) {
                          showToast(
                            err instanceof Error
                              ? err.message
                              : "Restart failed"
                          );
                        } finally {
                          setBusyBotId(null);
                        }
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-emerald-400 hover:bg-[#141414] text-left transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Restart Bot
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setEnvTarget({
                          open: true,
                          botId: activeMenuBot.id,
                          botName: activeMenuBot.name,
                          sourceType: activeMenuBot.source_type,
                          repoUrl: activeMenuBot.repo_url,
                          entryFile: activeMenuBot.entry_file,
                          envMasked: activeMenuBot.env_masked,
                          secretKeys: activeMenuBot.secret_keys,
                        });
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-white hover:bg-[#141414] text-left transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      Environment (.env)
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      handleWebhookAction(activeMenuBot.id, "set_webhook")
                    }
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-white hover:bg-[#141414] text-left transition-colors"
                  >
                    <Webhook className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    Set Webhook
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    handleWebhookAction(activeMenuBot.id, "delete_webhook")
                  }
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-white hover:bg-[#141414] text-left transition-colors"
                >
                  <PauseCircle className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  Pause
                </button>

                <div className="my-1 h-px bg-[#1F1F1F]" />

                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    setDeleteConfirmText("");
                    setDeleteTarget({
                      id: activeMenuBot.id,
                      name: activeMenuBot.name,
                    });
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium text-red-400 hover:bg-red-500/10 text-left transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
              </div>
            </div>
          </div>
        );
      })()}

      <EnvSheet
        open={envTarget.open}
        botId={envTarget.botId}
        botName={envTarget.botName}
        initialSourceType={envTarget.sourceType}
        initialRepoUrl={envTarget.repoUrl}
        initialEntryFile={envTarget.entryFile}
        initialEnvMasked={envTarget.envMasked}
        initialSecretKeys={envTarget.secretKeys}
        onClose={() => setEnvTarget({ open: false, botId: null })}
        onSaved={(msg) => {
          showToast(msg);
          fetchBots();
        }}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="animate-sheet-up w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-[#1F1F1F]">
              <div>
                <h2
                  style={{ fontFamily: "var(--font-inter), sans-serif" }}
                  className="text-base font-semibold tracking-tight text-white"
                >
                  Delete bot permanently
                </h2>
                <p className="text-xs text-[#8E8E93] mt-0.5">
                  This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-2 -mr-1 rounded-xl text-[#8E8E93] hover:text-white hover:bg-[#141414] transition-colors"
                aria-label="Close delete confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Type{" "}
                <span className="font-mono text-white bg-[#141414] border border-[#262626] px-1.5 py-0.5 rounded">
                  {deleteTarget.name}
                </span>{" "}
                to confirm permanent deletion.
              </p>

              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={deleteTarget.name}
                className="w-full rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
              />

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] py-2.5 text-sm font-medium text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    deleteConfirmText.trim() !== deleteTarget.name ||
                    busyBotId === deleteTarget.id
                  }
                  onClick={async () => {
                    const id = deleteTarget.id;
                    setDeleteTarget(null);
                    await handleDeleteBot(id);
                  }}
                  className="flex-1 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold py-2.5 text-sm transition-colors"
                >
                  Delete Bot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SettingsSheet
        open={settingsOpen}
        userEmail={userEmail}
        copyrightYear={copyrightYear}
        onClose={() => setSettingsOpen(false)}
        onSignOut={handleSignOut}
        onClearDiagnostics={() => {
          localStorage.removeItem("duhook_bot_id");
          setStatusMap({});
        }}
        onNotify={showToast}
      />

      <footer className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-10 mt-6 space-y-4">
        <div className="rounded-2xl border border-white/[0.09] bg-[#070707] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] p-4 flex items-center justify-between gap-3">
          <div className="text-xs text-[#8E8E93]">
            Enjoying free bot hosting?
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(8);
              setSupportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-black hover:bg-[#141414] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors"
          >
            <Heart className="w-3.5 h-3.5 text-[#A1A1AA]" />
            Support (Crypto)
          </button>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#737373]">
          <div className="flex items-center gap-1.5">
            <Link
              href="/terms"
              className="no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              Terms
            </Link>
            <span>·</span>
            <Link
              href="/privacy"
              className="no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              Privacy
            </Link>
            <span>·</span>
            <a
              href="mailto:duwebshq@gmail.com"
              className="no-underline hover:text-[#D4D4D4] hover:underline focus:underline transition-colors"
            >
              Support
            </a>
          </div>
          <div className="flex items-center gap-2.5 text-[#52525B]">
            <span>© {copyrightYear} Duhook</span>
            <VersionBadge />
          </div>
        </div>
      </footer>

      {supportOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="animate-sheet-up w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#1F1F1F]">
              <h2
                style={{ fontFamily: "var(--font-inter), sans-serif" }}
                className="text-base font-semibold tracking-tight text-white"
              >
                Support Duhook
              </h2>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="p-2 -mr-1 rounded-xl text-[#8E8E93] hover:text-white hover:bg-[#141414] transition-colors"
                aria-label="Close support modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-4 text-xs text-[#8E8E93] leading-relaxed">
              Duhook runs free without ads. If it helps you host your Telegram
              bots, you can support us with crypto:
            </p>

            <div className="mt-4 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#141414] border border-[#1F1F1F] text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setSupportCoin("usdt");
                  setSupportCopied(false);
                }}
                className={`py-2 rounded-lg transition-colors ${
                  supportCoin === "usdt"
                    ? "bg-[#262626] text-white"
                    : "text-[#8E8E93] hover:text-white"
                }`}
              >
                USDT / TRX
              </button>
              <button
                type="button"
                onClick={() => {
                  setSupportCoin("ltc");
                  setSupportCopied(false);
                }}
                className={`py-2 rounded-lg transition-colors ${
                  supportCoin === "ltc"
                    ? "bg-[#262626] text-white"
                    : "text-[#8E8E93] hover:text-white"
                }`}
              >
                Litecoin (LTC)
              </button>
            </div>

            {(() => {
              const activeAddress =
                supportCoin === "usdt"
                  ? "TEGufmQCndSUmKNGTco4cw8nqdFkE1wSSX"
                  : "ltc1q6q95q5pjxv8x6r8u9ss42xfl6pzsgahnxp5amy";
              const activeLabel =
                supportCoin === "usdt"
                  ? "USDT / TRX · TRC20 (Tron Network)"
                  : "Litecoin (LTC) · Native SegWit";

              return (
                <div className="mt-4 rounded-2xl border border-[#1F1F1F] bg-black p-4 space-y-3">
                  <div className="flex justify-center">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                        activeAddress
                      )}`}
                      alt={`${activeLabel} QR Code`}
                      width={160}
                      height={160}
                      className="rounded-xl bg-white p-1.5"
                    />
                  </div>
                  <div className="text-[11px] text-[#8E8E93]">
                    {activeLabel}
                  </div>
                  <div className="font-mono text-xs break-all text-zinc-200">
                    {activeAddress}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      navigator.vibrate?.(10);
                      await navigator.clipboard?.writeText(activeAddress);
                      setSupportCopied(true);
                      setTimeout(() => setSupportCopied(false), 2000);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold py-2.5 text-xs transition-colors"
                  >
                    {supportCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Address Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Address
                      </>
                    )}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
