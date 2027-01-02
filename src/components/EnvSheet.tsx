"use client";

import { useEffect, useRef, useState } from "react";
import { X, Loader2, Plus, Trash2, Eye, EyeOff, Upload } from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

interface EnvSheetProps {
  open: boolean;
  botId: string | null;
  botName?: string;
  initialSourceType?: "github" | "zip";
  initialRepoUrl?: string;
  initialEntryFile?: string;
  initialEnvMasked?: Record<string, string>;
  initialSecretKeys?: string[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}

interface EnvRow {
  id: string;
  key: string;
  value: string;
  isSecret: boolean;
  lockedMask?: boolean;
  revealed?: boolean;
}

function makeRowId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function looksSensitive(k: string): boolean {
  return /KEY|SECRET|TOKEN|PASSWORD|PASS|AUTH/i.test(k);
}

function parseEnvToRows(raw: string): EnvRow[] {
  const rows: EnvRow[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const clean = trimmed.startsWith("export ")
      ? trimmed.slice(7).trim()
      : trimmed;
    const idx = clean.indexOf("=");
    if (idx <= 0) continue;
    const key = clean.slice(0, idx).trim();
    let val = clean.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) {
      rows.push({
        id: makeRowId(),
        key,
        value: val,
        isSecret: looksSensitive(key),
        lockedMask: val === "••••••••",
        revealed: false,
      });
    }
  }
  return rows;
}

export default function EnvSheet({
  open,
  botId,
  botName,
  initialSourceType = "github",
  initialRepoUrl = "",
  initialEntryFile = "bot.py",
  initialEnvMasked = {},
  initialSecretKeys = [],
  onClose,
  onSaved,
}: EnvSheetProps) {
  const [repoUrl, setRepoUrl] = useState("");
  const [entryFile, setEntryFile] = useState("bot.py");
  const [editingEntry, setEditingEntry] = useState(false);
  const [needsRepoInput, setNeedsRepoInput] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [rows, setRows] = useState<EnvRow[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !botId) return;
    setError(null);
    setImportOpen(false);
    setImportText("");
    setImportStatus(null);
    setEditingEntry(false);
    setRepoUrl("");
    setNeedsRepoInput(false);

    let resolvedRepo = initialRepoUrl;
    const resolvedEntry = initialEntryFile || "bot.py";
    if (!resolvedRepo) {
      try {
        const raw = localStorage.getItem(`duhook_bot_meta_${botId}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { repo_url?: string };
          if (parsed.repo_url) resolvedRepo = parsed.repo_url;
        }
      } catch {
        // ignore
      }
    }

    let cancelled = false;

    const hydrateFromRows = (
      envMasked: Record<string, string>,
      secKeys: string[],
      nextRepo: string,
      nextEntry: string
    ) => {
      if (cancelled) return;
      if (nextRepo) {
        setRepoUrl(nextRepo);
        setNeedsRepoInput(false);
      } else {
        setNeedsRepoInput(initialSourceType !== "zip");
      }
      if (nextEntry) setEntryFile(nextEntry);
      const secretSet = new Set(secKeys);
      const entries = Object.entries(envMasked);
      if (entries.length > 0) {
        setRows(
          entries.map(([key, value]) => {
            const isSecret =
              secKeys.length > 0 ? secretSet.has(key) : looksSensitive(key);
            return {
              id: makeRowId(),
              key,
              value,
              isSecret,
              lockedMask: isSecret && value === "••••••••",
              revealed: false,
            };
          })
        );
      } else {
        setRows([
          {
            id: makeRowId(),
            key: "",
            value: "",
            isSecret: true,
            revealed: false,
          },
        ]);
      }
    };

    // Hydrate immediately from props, then refresh from Supabase /api/bots
    hydrateFromRows(
      initialEnvMasked,
      initialSecretKeys,
      resolvedRepo,
      resolvedEntry
    );

    getSupabaseBrowser()
      .auth.getSession()
      .then(({ data: { session } }) => {
        if (!session?.access_token || cancelled) return;
        return fetch("/api/bots", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        })
          .then((r) => r.json())
          .then((data) => {
            const found = (data.bots || []).find(
              (b: { id: string }) => b.id === botId
            );
            if (found) {
              hydrateFromRows(
                found.env_masked || {},
                found.secret_keys || [],
                found.repo_url || resolvedRepo,
                found.entry_file || resolvedEntry
              );
            }
          });
      })
      .catch(() => null);

    return () => {
      cancelled = true;
    };
  }, [
    open,
    botId,
    initialSourceType,
    initialRepoUrl,
    initialEntryFile,
    initialEnvMasked,
    initialSecretKeys,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  if (!open || !botId) return null;

  const handleFileImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const parsed = parseEnvToRows(content);
      setImportText(content);
      mergeParsedRows(parsed);
      setImportStatus(
        `Imported ${parsed.length} variable${parsed.length === 1 ? "" : "s"}`
      );
      setTimeout(() => setImportStatus(null), 4000);
    };
    reader.readAsText(file);
  };

  const mergeParsedRows = (parsed: EnvRow[]) => {
    if (parsed.length === 0) return;
    setRows((prev) => {
      const nonEmpty = prev.filter((r) => r.key.trim().length > 0);
      const map = new Map<string, EnvRow>();
      for (const r of nonEmpty) map.set(r.key.trim(), r);
      for (const r of parsed) map.set(r.key.trim(), r);
      return Array.from(map.values());
    });
  };

  const handleKeyPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    rowId: string
  ) => {
    const pasted = e.clipboardData.getData("text");
    if (!pasted.includes("=")) return;
    const parsed = parseEnvToRows(pasted);
    if (parsed.length === 0) return;
    e.preventDefault();

    setRows((prev) => {
      const idx = prev.findIndex((r) => r.id === rowId);
      if (idx === -1) return [...prev, ...parsed];
      const target = prev[idx];
      if (!target.key.trim() && !target.value.trim()) {
        const copy = [...prev];
        copy.splice(idx, 1, ...parsed);
        return copy;
      }
      return [...prev, ...parsed];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // Auto-apply any unapplied text sitting in the Bulk .env textarea
    const mergedMap = new Map<string, EnvRow>();
    for (const r of rows) {
      const k = r.key.trim();
      if (k) mergedMap.set(k, r);
    }
    if (importText.trim()) {
      for (const r of parseEnvToRows(importText)) {
        const k = r.key.trim();
        if (k) mergedMap.set(k, r);
      }
    }

    const envVars: Record<string, string> = {};
    const secretKeys: string[] = [];
    for (const r of mergedMap.values()) {
      const k = r.key.trim();
      if (!k) continue;
      envVars[k] = r.value;
      if (r.isSecret) secretKeys.push(k);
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
          source_type: initialSourceType,
          repo_url: repoUrl,
          entry_file: entryFile.trim() || "bot.py",
          env_vars: envVars,
          secret_keys: secretKeys,
          replace_env: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to restart bot");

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
              <div className="mt-1 flex items-center gap-2 text-[11px] text-[#8E8E93]">
                <span>Entry:</span>
                {!editingEntry ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-mono text-zinc-200">{entryFile}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setEditingEntry(true)}
                      className="text-[#737373] hover:text-white transition-colors"
                    >
                      Edit
                    </button>
                  </span>
                ) : (
                  <input
                    type="text"
                    disabled={saving}
                    value={entryFile}
                    onChange={(e) => setEntryFile(e.target.value)}
                    onBlur={() => setEditingEntry(false)}
                    autoFocus
                    className="w-28 h-6 rounded border border-white/20 bg-[#050505] px-1.5 text-[11px] font-mono text-white focus:outline-none"
                  />
                )}
              </div>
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

            {needsRepoInput && initialSourceType !== "zip" && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#A1A1AA]">
                    GitHub Repo URL (needed to restart runner)
                  </label>
                  <input
                    type="url"
                    required
                    disabled={saving}
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/username/repo"
                    className="w-full h-9 rounded-lg border border-white/15 bg-[#050505] px-2.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-white/35 focus:outline-none"
                  />
                </div>
              )}

            {/* Variable Rows */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
              {rows.map((row) => (
                <div key={row.id} className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      disabled={saving}
                      placeholder="KEY"
                      value={row.key}
                      onPaste={(e) => handleKeyPaste(e, row.id)}
                      onChange={(e) => {
                        const nextKey = e.target.value;
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? {
                                  ...r,
                                  key: nextKey,
                                  isSecret:
                                    r.key === "" && looksSensitive(nextKey)
                                      ? true
                                      : r.isSecret,
                                }
                              : r
                          )
                        );
                      }}
                      className="w-[38%] h-8 rounded-lg border border-white/[0.11] bg-[#050505] px-2.5 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                    />
                    <div className="relative flex-1">
                      <input
                        type={
                          row.isSecret && (!row.revealed || row.lockedMask)
                            ? "password"
                            : "text"
                        }
                        disabled={saving}
                        placeholder={row.lockedMask ? "Saved (hidden)" : "Value"}
                        value={row.value}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? {
                                    ...r,
                                    value: e.target.value,
                                    lockedMask: false,
                                  }
                                : r
                            )
                          )
                        }
                        className="w-full h-8 rounded-lg border border-white/[0.11] bg-[#050505] pl-2.5 pr-7 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                      />
                      {row.isSecret && !row.lockedMask && (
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
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={saving || row.lockedMask}
                      onClick={() =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? { ...r, isSecret: !r.isSecret }
                              : r
                          )
                        )
                      }
                      className={`h-8 px-2 rounded-lg border text-[10px] font-medium shrink-0 transition-colors ${
                        row.isSecret
                          ? "border-white/[0.12] bg-[#141414] text-zinc-300"
                          : "border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-300"
                      }`}
                      title="Toggle Secret (write-only) vs Config (readable)"
                    >
                      {row.isSecret ? "Secret" : "Config"}
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        if (confirmDeleteId !== row.id) {
                          navigator.vibrate?.(8);
                          setConfirmDeleteId(row.id);
                          setTimeout(() => {
                            setConfirmDeleteId((curr) =>
                              curr === row.id ? null : curr
                            );
                          }, 3000);
                          return;
                        }
                        navigator.vibrate?.(12);
                        setConfirmDeleteId(null);
                        setRows((prev) =>
                          prev.length > 1
                            ? prev.filter((r) => r.id !== row.id)
                            : [
                                {
                                  id: makeRowId(),
                                  key: "",
                                  value: "",
                                  isSecret: true,
                                  revealed: false,
                                },
                              ]
                        );
                      }}
                      className={`rounded-lg transition-colors ${
                        confirmDeleteId === row.id
                          ? "px-2 py-1 text-[10px] font-mono font-semibold bg-red-500/20 text-red-400 border border-red-500/40"
                          : "p-1.5 text-[#737373] hover:text-red-400 hover:bg-white/[0.04]"
                      }`}
                      aria-label={
                        confirmDeleteId === row.id
                          ? "Confirm remove variable"
                          : "Remove variable"
                      }
                    >
                      {confirmDeleteId === row.id ? (
                        "Delete?"
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                navigator.vibrate?.(8);
                const newId = makeRowId();
                setRows((prev) => [
                  ...prev,
                  {
                    id: newId,
                    key: "",
                    value: "",
                    isSecret: true,
                    revealed: false,
                  },
                ]);
                setNewlyAddedId(newId);
                setTimeout(() => {
                  const el = document.getElementById(`env-row-${newId}`);
                  el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  const input = el?.querySelector("input");
                  input?.focus();
                }, 50);
                setTimeout(() => {
                  setNewlyAddedId((curr) => (curr === newId ? null : curr));
                }, 2000);
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA] hover:text-white py-0.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add new variable
              {newlyAddedId && (
                <span className="ml-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-400">
                  Added
                </span>
              )}
            </button>

            {importOpen && (
              <div className="rounded-xl border border-white/[0.08] bg-black p-2.5 space-y-2">
                <div className="text-[11px] text-[#8E8E93]">
                  Bulk .env paste or file import
                </div>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={"WEBHOOK_SECRET=...\nSUPPORT_EMAIL=duwebshq@gmail.com"}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#050505] px-2.5 py-2 text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".env,.txt,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileImport(file);
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/[0.1] bg-[#050505] hover:bg-[#141414] text-[11px] font-medium text-zinc-200 transition-colors"
                    >
                      <Upload className="w-3 h-3" />
                      Upload file
                    </button>
                    {importStatus && (
                      <span className="text-[11px] text-[#10B981]">
                        {importStatus}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setImportOpen(false)}
                      className="px-2 py-1 text-[11px] text-[#8E8E93] hover:text-white"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseEnvToRows(importText);
                        mergeParsedRows(parsed);
                        setImportStatus(
                          `Imported ${parsed.length} variable${
                            parsed.length === 1 ? "" : "s"
                          }`
                        );
                        setImportText("");
                        setImportOpen(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#1C1C1C] hover:bg-[#262626] text-[11px] font-medium text-white"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Action Bar */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                disabled={saving}
                onClick={() => setImportOpen((v) => !v)}
                className="h-9 px-3 rounded-xl border border-white/[0.08] bg-black hover:bg-[#141414] disabled:opacity-50 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors"
              >
                Import .env
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-black hover:bg-[#141414] disabled:opacity-50 text-xs font-medium text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold text-xs transition-colors"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
                      <span>Restarting...</span>
                    </>
                  ) : (
                    "Save & Restart"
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
