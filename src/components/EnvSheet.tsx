"use client";

import { useEffect, useState } from "react";
import { X, Loader2, Plus, Trash2, Eye, EyeOff } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface EnvSheetProps {
  open: boolean;
  botId: string | null;
  botName?: string;
  initialRepoUrl?: string;
  initialEntryFile?: string;
  initialEnvMasked?: Record<string, string>;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

interface EnvRow {
  id: string;
  key: string;
  value: string;
  revealed?: boolean;
}

function makeRowId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function isSensitiveKey(k: string): boolean {
  return /KEY|SECRET|TOKEN|PASSWORD|PASS|AUTH/i.test(k);
}

function maskRecord(rec: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    out[k] = isSensitiveKey(k) ? "••••••••" : v;
  }
  return out;
}

function recordToRows(rec: Record<string, string>): EnvRow[] {
  const entries = Object.entries(rec);
  if (entries.length === 0) {
    return [{ id: makeRowId(), key: "", value: "", revealed: false }];
  }
  return entries.map(([key, value]) => ({
    id: makeRowId(),
    key,
    value,
    revealed: false,
  }));
}

function parseEnvToRows(raw: string): EnvRow[] {
  const rows: EnvRow[] = [];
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
    if (key) rows.push({ id: makeRowId(), key, value: val, revealed: false });
  }
  return rows.length > 0
    ? rows
    : [{ id: makeRowId(), key: "", value: "", revealed: false }];
}

function serializeRows(rows: EnvRow[], maskSecrets = false): string {
  return rows
    .filter((r) => r.key.trim().length > 0)
    .map((r) => {
      const k = r.key.trim();
      const v = maskSecrets && isSensitiveKey(k) ? "••••••••" : r.value;
      return `${k}=${v}`;
    })
    .join("\n");
}

function rowsToRecord(rows: EnvRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const k = r.key.trim();
    if (k) out[k] = r.value;
  }
  return out;
}

export default function EnvSheet({
  open,
  botId,
  botName,
  initialRepoUrl = "",
  initialEntryFile = "bot.py",
  initialEnvMasked = {},
  onClose,
  onSaved,
}: EnvSheetProps) {
  const [mode, setMode] = useState<"rows" | "bulk">("rows");
  const [repoUrl, setRepoUrl] = useState("");
  const [entryFile, setEntryFile] = useState("bot.py");
  const [editingEntry, setEditingEntry] = useState(false);
  const [rows, setRows] = useState<EnvRow[]>([
    { id: "init", key: "", value: "", revealed: false },
  ]);
  const [bulkText, setBulkText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !botId) return;
    setError(null);
    setMode("rows");
    setEditingEntry(false);

    // Hydrate from DB record first; fall back to localStorage cache if needed
    let resolvedRepo = initialRepoUrl;
    let resolvedEntry = initialEntryFile || "bot.py";
    let resolvedEnv = initialEnvMasked;

    try {
      const raw = localStorage.getItem(`duhook_bot_meta_${botId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          repo_url?: string;
          entry_file?: string;
          env_text?: string;
        };
        if (!resolvedRepo && parsed.repo_url) resolvedRepo = parsed.repo_url;
        if (!initialEntryFile && parsed.entry_file) {
          resolvedEntry = parsed.entry_file;
        }
        if (
          Object.keys(resolvedEnv).length === 0 &&
          parsed.env_text
        ) {
          resolvedEnv = maskRecord(rowsToRecord(parseEnvToRows(parsed.env_text)));
        }
      }
    } catch {
      // ignore malformed cache
    }

    setRepoUrl(resolvedRepo);
    setEntryFile(resolvedEntry);
    const hydratedRows = recordToRows(resolvedEnv);
    setRows(hydratedRows);
    setBulkText(serializeRows(hydratedRows, true));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    open,
    botId,
    initialRepoUrl,
    initialEntryFile,
    initialEnvMasked,
    saving,
    onClose,
  ]);

  if (!open || !botId) return null;

  const switchMode = (next: "rows" | "bulk") => {
    if (next === mode) return;
    if (next === "bulk") {
      setBulkText(serializeRows(rows, true));
    } else {
      setRows(parseEnvToRows(bulkText));
    }
    setMode(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeRows = mode === "bulk" ? parseEnvToRows(bulkText) : rows;

    if (!repoUrl.startsWith("http")) {
      setError("Repository URL is not saved on this bot record.");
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
          repo_url: repoUrl,
          entry_file: entryFile.trim() || "bot.py",
          env_vars: rowsToRecord(activeRows),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to restart bot");

      const maskedText = serializeRows(activeRows, true);
      localStorage.setItem(
        `duhook_bot_meta_${botId}`,
        JSON.stringify({
          repo_url: repoUrl,
          entry_file: entryFile.trim() || "bot.py",
          env_text: maskedText,
        })
      );
      onSaved("Saved & restarted");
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
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <div className="min-w-0">
              <h2
                style={{ fontFamily: "var(--font-inter), sans-serif" }}
                className="text-sm font-semibold tracking-tight text-white truncate"
              >
                Environment {botName ? `· ${botName}` : ""}
              </h2>
              <p className="text-[11px] text-[#8E8E93] mt-0.5">
                Manage runtime variables &amp; restart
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

            {/* Mode Switch + Compact Entry Chip */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-white/[0.08] bg-black p-0.5 text-[11px]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => switchMode("rows")}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    mode === "rows"
                      ? "bg-[#262626] text-white font-medium"
                      : "text-[#8E8E93] hover:text-white"
                  }`}
                >
                  Rows
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => switchMode("bulk")}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    mode === "bulk"
                      ? "bg-[#262626] text-white font-medium"
                      : "text-[#8E8E93] hover:text-white"
                  }`}
                >
                  Bulk .env
                </button>
              </div>

              {!editingEntry ? (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black px-2.5 py-1 text-[11px]">
                  <span className="text-[#737373]">Entry:</span>
                  <span className="font-mono text-zinc-200">{entryFile}</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setEditingEntry(true)}
                    className="text-[#8E8E93] hover:text-white ml-1 transition-colors"
                  >
                    Edit
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  disabled={saving}
                  value={entryFile}
                  onChange={(e) => setEntryFile(e.target.value)}
                  onBlur={() => setEditingEntry(false)}
                  autoFocus
                  className="w-32 h-7 rounded-lg border border-white/20 bg-[#050505] px-2 text-[11px] font-mono text-white text-right focus:outline-none"
                />
              )}
            </div>

            {mode === "rows" ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                {rows.map((row) => (
                  <div key={row.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      disabled={saving}
                      placeholder="KEY"
                      value={row.key}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, key: e.target.value } : r
                          )
                        )
                      }
                      className="w-[42%] h-8 rounded-lg border border-white/[0.11] bg-[#050505] px-2.5 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                    />
                    <div className="relative flex-1">
                      <input
                        type={row.revealed ? "text" : "password"}
                        disabled={saving}
                        placeholder="VALUE"
                        value={row.value}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, value: e.target.value }
                                : r
                            )
                          )
                        }
                        className="w-full h-8 rounded-lg border border-white/[0.11] bg-[#050505] pl-2.5 pr-7 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? { ...r, revealed: !r.revealed }
                                : r
                            )
                          )
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-white"
                        aria-label="Toggle value visibility"
                      >
                        {row.revealed ? (
                          <EyeOff className="w-3 h-3" />
                        ) : (
                          <Eye className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setRows((prev) =>
                          prev.length > 1
                            ? prev.filter((r) => r.id !== row.id)
                            : [
                                {
                                  id: makeRowId(),
                                  key: "",
                                  value: "",
                                  revealed: false,
                                },
                              ]
                        )
                      }
                      className="p-1.5 rounded-lg text-[#737373] hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                      aria-label="Remove variable"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      { id: makeRowId(), key: "", value: "", revealed: false },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA] hover:text-white py-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Variable
                </button>
              </div>
            ) : (
              <textarea
                rows={6}
                disabled={saving}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"WEBHOOK_SECRET=my_secret\nAPI_ID=123456"}
                className="w-full rounded-lg border border-white/[0.11] bg-[#050505] px-3 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25 disabled:opacity-50"
              />
            )}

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
