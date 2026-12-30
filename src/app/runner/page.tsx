"use client";

import { useEffect, useState } from "react";

export default function RunnerPage() {
  const [repoUrl, setRepoUrl] = useState("");
  const [botToken, setBotToken] = useState("");
  const [entryFile, setEntryFile] = useState("bot.py");
  const [botId, setBotId] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("duhook_bot_id");
    if (saved) setBotId(saved);
  }, []);

  async function handleDeploy() {
    if (!repoUrl.trim() || !botToken.trim()) {
      setOutput("Please enter both GitHub Repo URL and Bot Token.");
      return;
    }
    setLoading(true);
    setOutput("Cloning repo, installing dependencies, and starting bot...");
    try {
      const res = await fetch("/api/runner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "deploy",
          repo_url: repoUrl.trim(),
          bot_token: botToken.trim(),
          entry_file: entryFile.trim() || "bot.py",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Deploy failed");
      setBotId(data.bot_id);
      localStorage.setItem("duhook_bot_id", data.bot_id);
      setOutput(`Bot ID: ${data.bot_id}\nStatus: ${data.result}`);
    } catch (err) {
      setOutput(`Error: ${err instanceof Error ? err.message : "Failed"}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleAction(action: "logs" | "stop") {
    if (!botId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/runner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, bot_id: botId }),
      });
      const data = await res.json();
      setOutput(data.logs || data.result || "Done.");
    } catch (err) {
      setOutput(`Error: ${err instanceof Error ? err.message : "Failed"}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-xl p-6 space-y-4">
        <div>
          <h1 className="text-xl font-semibold">duhook Bot Runner</h1>
          <p className="text-sm text-neutral-400 mt-1">
            Paste any public Python Telegram bot GitHub repo + Bot Token to run it 24/7.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">GitHub Repo URL</label>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/username/my-telegram-bot"
              className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Telegram Bot Token</label>
            <input
              type="password"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
              className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Entry File</label>
            <input
              type="text"
              value={entryFile}
              onChange={(e) => setEntryFile(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-sm"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleDeploy}
            disabled={loading}
            className="flex-1 py-2.5 rounded-lg bg-white text-black font-medium text-sm disabled:opacity-50"
          >
            Deploy Bot
          </button>
          <button
            onClick={() => handleAction("logs")}
            disabled={loading || !botId}
            className="px-4 py-2.5 rounded-lg bg-neutral-800 text-white text-sm disabled:opacity-50"
          >
            Logs
          </button>
          <button
            onClick={() => handleAction("stop")}
            disabled={loading || !botId}
            className="px-4 py-2.5 rounded-lg bg-neutral-800 text-white text-sm disabled:opacity-50"
          >
            Stop
          </button>
        </div>

        {output && (
          <pre className="p-3 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
            {output}
          </pre>
        )}
      </div>
    </main>
  );
}
