"use client";

import { useEffect, useState } from "react";
import { X, RefreshCw, Terminal } from "lucide-react";
import type { WebhookLogRecord } from "@/lib/supabase";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface LogsSheetProps {
  open: boolean;
  botId: string | null;
  botName?: string;
  targetHandler?: string;
  onClose: () => void;
}

export default function LogsSheet({
  open,
  botId,
  botName,
  targetHandler,
  onClose,
}: LogsSheetProps) {
  const [logs, setLogs] = useState<WebhookLogRecord[]>([]);
  const [runnerLogs, setRunnerLogs] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const isRunner = targetHandler === "github_runner" && Boolean(botId);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const {
        data: { session },
      } = await getSupabaseBrowser().auth.getSession();
      const authHeaders: Record<string, string> = session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : {};

      if (isRunner && botId) {
        const res = await fetch("/api/runner", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({ action: "logs", supabase_bot_id: botId }),
        });
        const data = await res.json();
        setRunnerLogs(data.logs || data.error || "No runner logs yet.");
      } else {
        setRunnerLogs(null);
        const url = botId ? `/api/logs?botId=${botId}` : "/api/logs";
        const res = await fetch(url, { headers: authHeaders });
        const data = await res.json();
        setLogs(data.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchLogs();
    } else {
      setAutoRefresh(false);
    }
  }, [open, botId, targetHandler]);

  useEffect(() => {
    if (!open || !autoRefresh) return;
    const timer = setInterval(() => {
      fetchLogs();
    }, 5000);
    return () => clearInterval(timer);
  }, [open, autoRefresh, botId, targetHandler]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="animate-sheet-up w-full sm:max-w-2xl max-h-[85vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-[#1F1F1F]">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-[#A1A1AA]" />
            <div>
              <h2
                style={{ fontFamily: "var(--font-inter), sans-serif" }}
                className="text-base font-semibold tracking-tight text-white"
              >
                {isRunner ? "Runner Logs" : "Webhook Event Logs"}{" "}
                {botName ? `· ${botName}` : ""}
              </h2>
              <p className="text-xs text-[#8E8E93]">
                {isRunner
                  ? "Live Python runner output (stdout / stderr)"
                  : "Live feed from Supabase webhook_logs"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                autoRefresh
                  ? "border-white/20 bg-[#141414] text-white"
                  : "border-white/[0.08] bg-black text-[#8E8E93] hover:text-white"
              }`}
              title="Auto-refresh every 5s"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  autoRefresh ? "bg-[#10B981] animate-pulse" : "bg-[#52525B]"
                }`}
              />
              Live
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.vibrate?.(8);
                fetchLogs();
              }}
              className="p-2 rounded-xl text-[#8E8E93] hover:text-white hover:bg-[#141414] transition-colors"
              aria-label="Refresh logs"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[#8E8E93] hover:text-white hover:bg-[#141414] transition-colors"
              aria-label="Close logs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 font-mono text-xs">
          {isRunner ? (
            <pre className="rounded-xl border border-[#1F1F1F] bg-black p-4 text-[11px] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words min-h-[200px]">
              {loading && !runnerLogs
                ? "Fetching live runner logs..."
                : runnerLogs || "No runner logs yet."}
            </pre>
          ) : (
            <>
              {logs.length === 0 && !loading && (
                <div className="text-center py-10 text-zinc-500">
                  No webhook events recorded yet.
                </div>
              )}

              {logs.map((log) => {
                const isOk = log.status_code >= 200 && log.status_code < 300;
                return (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#1F1F1F] bg-black p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isOk
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-red-500/15 text-red-400"
                          }`}
                        >
                          {log.status_code}
                        </span>
                        <span className="text-zinc-200 font-semibold">
                          {log.update_type}
                        </span>
                        {log.telegram_user_id && (
                          <span className="text-zinc-500">
                            uid:{log.telegram_user_id}
                          </span>
                        )}
                      </div>
                      <span className="text-zinc-500">{log.execution_ms}ms</span>
                    </div>

                    {log.payload_summary && (
                      <p className="text-zinc-400 truncate">
                        {log.payload_summary}
                      </p>
                    )}

                    {log.error_trace && (
                      <pre className="mt-1 rounded bg-red-950/30 p-2 text-[11px] text-red-400 overflow-x-auto">
                        {log.error_trace}
                      </pre>
                    )}

                    <div className="text-[10px] text-zinc-500">
                      {new Date(log.created_at).toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
