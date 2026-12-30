"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Sun,
  Moon,
  Activity,
  Webhook,
  Trash2,
  Terminal,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  PauseCircle,
  LogOut,
  Copy,
  Check,
  Heart,
  X,
} from "lucide-react";
import BotSetupSheet from "./BotSetupSheet";
import LogsSheet from "./LogsSheet";
import AuthScreen from "./AuthScreen";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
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
}

interface WebhookCheckResult {
  pending_update_count?: number;
  last_error_message?: string;
  url?: string;
}

export default function Dashboard() {
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [bots, setBots] = useState<BotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dark, setDark] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [logsTarget, setLogsTarget] = useState<{
    open: boolean;
    botId: string | null;
    botName?: string;
  }>({ open: false, botId: null });
  const [busyBotId, setBusyBotId] = useState<string | null>(null);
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
      const res = await fetch("/api/bots", { headers });
      const data = await res.json();
      setBots(data.bots ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email ?? null);
      setAuthChecked(true);
      if (session) {
        fetchBots();
      } else {
        setLoading(false);
      }
    });
  }, []);

  const toggleTheme = () => {
    navigator.vibrate?.(8);
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

  const handleWebhookAction = async (
    botId: string,
    action: "set_webhook" | "delete_webhook"
  ) => {
    navigator.vibrate?.(12);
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
    setBusyBotId(botId);
    try {
      const supabase = getSupabaseBrowser();
      const { error } = await supabase.from("bots").delete().eq("id", botId);
      if (error) {
        console.error("Delete failed:", error.message);
      }
      await fetchBots();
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

  const statusBadge = (status: BotStatus) => {
    if (status === "ACTIVE") {
      const handleSignOut = async () => {
    navigator.vibrate?.(8);
    await getSupabaseBrowser().auth.signOut();
    setUserEmail(null);
    setBots([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-black text-zinc-500 text-xs font-mono">
        Checking session...
      </div>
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

  return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" /> ACTIVE
        </span>
      );
    }
    if (status === "ERROR") {
      const handleSignOut = async () => {
    navigator.vibrate?.(8);
    await getSupabaseBrowser().auth.signOut();
    setUserEmail(null);
    setBots([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-black text-zinc-500 text-xs font-mono">
        Checking session...
      </div>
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

  return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-red-400 border border-red-500/30">
          <AlertTriangle className="w-3 h-3" /> ERROR
        </span>
      );
    }
    const handleSignOut = async () => {
    navigator.vibrate?.(8);
    await getSupabaseBrowser().auth.signOut();
    setUserEmail(null);
    setBots([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-black text-zinc-500 text-xs font-mono">
        Checking session...
      </div>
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

  return (
      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-500/15 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-zinc-400 border border-zinc-500/30">
        <PauseCircle className="w-3 h-3" /> PAUSED
      </span>
    );
  };

  const handleSignOut = async () => {
    navigator.vibrate?.(8);
    await getSupabaseBrowser().auth.signOut();
    setUserEmail(null);
    setBots([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-black text-zinc-500 text-xs font-mono">
        Checking session...
      </div>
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

  const copyWebhookUrl = async (botId: string) => {
    navigator.vibrate?.(8);
    const url = `${window.location.origin}/api/webhook/${botId}`;
    await navigator.clipboard?.writeText(url);
    setCopiedId(botId);
    showToast("Webhook URL copied");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const totalUpdatesToday = bots.reduce((sum, b) => sum + b.updates_today, 0);
  const activeCount = bots.filter((b) => b.status === "ACTIVE").length;

  return (
    <div className="min-h-screen pb-24">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-[#222222] bg-[#f7f7f5]/85 dark:bg-black/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1
                style={{ fontFamily: "var(--font-instrument-serif), serif" }}
                className="text-2xl tracking-tight text-zinc-900 dark:text-[#fcfdff]"
              >
                Duhook
              </h1>
              <span className="hidden sm:inline-block rounded-full border border-white/[0.1] bg-[#0a0a0c] px-2 py-0.5 text-[10px] font-mono text-[#11ff99]">
                CONSOLE
              </span>
            </div>
            <p className="text-[11px] text-[#a1a4a5] font-mono truncate">
              {userEmail}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setLogsTarget({ open: true, botId: null, botName: "All Bots" })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#222222] p-2 sm:px-2.5 sm:py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-[#111111]"
              aria-label="View all logs"
            >
              <Terminal className="w-4 h-4 text-emerald-500" />
              <span className="hidden sm:inline">Logs</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-zinc-200 dark:border-[#222222] hover:bg-zinc-100 dark:hover:bg-[#111111]"
              aria-label="Toggle theme"
            >
              {dark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.vibrate?.(10);
                setSetupOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 dark:bg-[#fcfdff] hover:opacity-90 text-white dark:text-black font-semibold px-3 py-2 text-xs whitespace-nowrap transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bot
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="p-2 rounded-lg border border-zinc-200 dark:border-[#222222] hover:bg-zinc-100 dark:hover:bg-[#111111]"
              aria-label="Sign out"
              title={`Sign out (${userEmail})`}
            >
              <LogOut className="w-4 h-4 text-zinc-500" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 pt-5">
        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-3 gap-2.5 mb-5 font-mono">
          <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#0a0a0c] p-3">
            <div className="text-[10px] uppercase text-[#a1a4a5]">Active Bots</div>
            <div className="text-lg font-bold mt-0.5">
              {activeCount}{" "}
              <span className="text-xs font-normal text-[#a1a4a5]">
                / {bots.length}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#0a0a0c] p-3">
            <div className="text-[10px] uppercase text-[#a1a4a5]">
              Updates Today
            </div>
            <div className="text-lg font-bold mt-0.5">{totalUpdatesToday}</div>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#0a0a0c] p-3">
            <div className="text-[10px] uppercase text-[#a1a4a5]">Runtime</div>
            <div className="text-[11px] font-semibold text-[#11ff99] mt-1.5 whitespace-nowrap">
              ● Operational
            </div>
          </div>
        </div>
        {toast && (
          <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-mono text-emerald-400">
            {toast}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-zinc-500 gap-2 text-sm font-mono">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Loading bots from Supabase...
          </div>
        ) : bots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-[#222222] p-10 text-center">
            <p className="font-display text-xl uppercase tracking-wide">
              No Bots Connected
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Tap &ldquo;Add Bot&rdquo; to register your first serverless
              Telegram webhook.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bots.map((bot) => {
              const isBusy = busyBotId === bot.id;
              const checkInfo = statusMap[bot.id];

              const handleSignOut = async () => {
    navigator.vibrate?.(8);
    await getSupabaseBrowser().auth.signOut();
    setUserEmail(null);
    setBots([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f7f5] dark:bg-black text-zinc-500 text-xs font-mono">
        Checking session...
      </div>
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

  return (
                <div
                  key={bot.id}
                  className="rounded-2xl border border-zinc-200 dark:border-[#222222] bg-zinc-50 dark:bg-[#0a0a0a] p-4 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-[#fcfdff]">
                          {bot.name}
                        </h2>
                        <p className="text-xs font-mono text-[#a1a4a5]">
                          {bot.bot_token_masked} · {bot.target_handler}
                        </p>
                      </div>
                      {statusBadge(bot.status)}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-mono">
                      <div className="rounded-lg border border-zinc-200 dark:border-[#222222] bg-white dark:bg-black p-2.5">
                        <div className="text-zinc-500 text-[10px] uppercase">
                          Updates Today
                        </div>
                        <div className="text-base font-bold mt-0.5">
                          {bot.updates_today}
                        </div>
                      </div>
                      <div className="rounded-lg border border-zinc-200 dark:border-[#222222] bg-white dark:bg-black p-2.5">
                        <div className="text-zinc-500 text-[10px] uppercase">
                          Last Ping
                        </div>
                        <div className="text-xs mt-1 truncate">
                          {bot.last_ping_at
                            ? new Date(bot.last_ping_at).toLocaleTimeString()
                            : "Never"}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => copyWebhookUrl(bot.id)}
                      className="mt-2 w-full flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-[#222222] bg-white dark:bg-black px-2.5 py-1.5 text-[11px] font-mono text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      <span className="truncate">
                        /api/webhook/{bot.id}
                      </span>
                      {copiedId === bot.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>

                    {checkInfo && (
                      <div className="mt-2 rounded-lg border border-zinc-200 dark:border-[#222222] bg-white dark:bg-black p-2.5 text-[11px] font-mono space-y-1">
                        <div>
                          Pending:{" "}
                          <span className="text-emerald-400">
                            {checkInfo.pending_update_count ?? 0}
                          </span>
                        </div>
                        {checkInfo.last_error_message && (
                          <div className="text-red-400 truncate">
                            Last Error: {checkInfo.last_error_message}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* One-click Webhook Controls */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-zinc-200 dark:border-[#222222]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleWebhookAction(bot.id, "set_webhook")}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 py-2 text-xs font-medium disabled:opacity-50"
                    >
                      <Webhook className="w-3.5 h-3.5" />
                      Set
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCheckStatus(bot.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-300 dark:border-[#222222] hover:bg-zinc-100 dark:hover:bg-[#161616] py-2 text-xs font-medium disabled:opacity-50"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      Check
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleWebhookAction(bot.id, "delete_webhook")
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-300 dark:border-[#222222] hover:bg-red-500/10 hover:text-red-400 py-2 text-xs font-medium disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Pause
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(8);
                        setLogsTarget({
                          open: true,
                          botId: bot.id,
                          botName: bot.name,
                        });
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-300 dark:border-[#222222] hover:bg-zinc-100 dark:hover:bg-[#161616] py-2 text-xs font-medium"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      Logs
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteBot(bot.id)}
                      className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 py-2 text-xs font-medium disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Permanently
                    </button>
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
        onCreated={fetchBots}
      />

      <LogsSheet
        open={logsTarget.open}
        botId={logsTarget.botId}
        botName={logsTarget.botName}
        onClose={() => setLogsTarget({ open: false, botId: null })}
      />

      <footer className="max-w-5xl mx-auto px-4 pt-6 pb-8 mt-6 space-y-4">
        <div className="rounded-xl border border-zinc-200 dark:border-[#222222] bg-zinc-50 dark:bg-[#0a0a0a] p-3.5 flex items-center justify-between gap-3">
          <div className="text-xs text-zinc-600 dark:text-zinc-400">
            Enjoying free bot hosting?
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(8);
              setSupportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-400 whitespace-nowrap transition-colors"
          >
            <Heart className="w-3.5 h-3.5" />
            Support (Crypto)
          </button>
        </div>
        <div className="text-center text-[11px] font-mono text-zinc-500">
          © {new Date().getFullYear()} Duhook · Zero-Cost Serverless
        </div>
      </footer>

      {supportOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="animate-sheet-up w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-zinc-200 dark:border-[#222222] bg-white dark:bg-[#0a0a0a] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-[#222222]">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-400" />
                <h2 className="font-display text-xl font-bold uppercase tracking-wide">
                  Support Duhook
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#161616]"
                aria-label="Close support modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
              Duhook runs 100% free without ads. If it helps you host your
              Telegram bots, you can support us with crypto:
            </p>

            <div className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-[#222222] text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setSupportCoin("usdt");
                  setSupportCopied(false);
                }}
                className={`py-1.5 rounded-md transition-colors ${
                  supportCoin === "usdt"
                    ? "bg-white dark:bg-[#161616] text-zinc-900 dark:text-white shadow-sm"
                    : "text-zinc-500"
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
                className={`py-1.5 rounded-md transition-colors ${
                  supportCoin === "ltc"
                    ? "bg-white dark:bg-[#161616] text-zinc-900 dark:text-white shadow-sm"
                    : "text-zinc-500"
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
                <div className="mt-3 rounded-xl border border-zinc-200 dark:border-[#222222] bg-zinc-50 dark:bg-black p-3 space-y-3">
                  <div className="flex justify-center">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                        activeAddress
                      )}`}
                      alt={`${activeLabel} QR Code`}
                      width={160}
                      height={160}
                      className="rounded-lg bg-white p-1.5"
                    />
                  </div>
                  <div className="text-[10px] font-mono uppercase text-zinc-500">
                    {activeLabel}
                  </div>
                  <div className="font-mono text-xs break-all text-zinc-800 dark:text-zinc-200">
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
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold py-2 text-xs transition-colors"
                  >
                    {supportCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Address Copied!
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
