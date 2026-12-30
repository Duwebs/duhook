"use client";

import { useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { Lock, Mail, ArrowRight } from "lucide-react";

interface AuthScreenProps {
  onAuthenticated: () => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    navigator.vibrate?.(10);
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = getSupabaseBrowser();
      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          onAuthenticated();
        } else {
          setMessage(
            "Account created! Check your email to confirm, or sign in."
          );
          setMode("login");
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        onAuthenticated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "github" | "google") => {
    navigator.vibrate?.(10);
    setError(null);
    const { error: oauthErr } = await getSupabaseBrowser().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (oauthErr) {
      setError(oauthErr.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#f7f7f5] dark:bg-black">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-[#fcfcfa] dark:bg-[#0a0a0c] p-6 shadow-2xl">
        <div className="mb-6">
          <h1
            style={{ fontFamily: "var(--font-instrument-serif), serif" }}
            className="text-4xl font-normal tracking-tight text-zinc-900 dark:text-[#fcfdff]"
          >
            Duhook
          </h1>
          <p className="text-xs font-mono text-[#a1a4a5] mt-1">
            Zero-Cost Serverless Bot Control Plane
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-200/70 dark:bg-black border border-zinc-200 dark:border-[#222222] mb-5 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`py-2 rounded-md transition-colors ${
              mode === "login"
                ? "bg-white dark:bg-[#161616] text-zinc-900 dark:text-white shadow-sm"
                : "text-zinc-500"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`py-2 rounded-md transition-colors ${
              mode === "signup"
                ? "bg-white dark:bg-[#161616] text-zinc-900 dark:text-white shadow-sm"
                : "text-zinc-500"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400 font-mono">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400 font-mono">
              {message}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-white dark:bg-black pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 dark:border-[#222222] bg-white dark:bg-black pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#fcfdff] hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold py-2.5 text-sm transition-colors"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login to Dashboard"
              : "Create Free Account"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] font-mono text-zinc-500">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-[#222222]" />
          <span>OR</span>
          <div className="h-px flex-1 bg-zinc-200 dark:bg-[#222222]" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleOAuth("google")}
            className="rounded-lg border border-zinc-300 dark:border-[#222222] bg-white dark:bg-black hover:bg-zinc-100 dark:hover:bg-[#161616] py-2.5 text-xs font-medium transition-colors"
          >
            Google
          </button>
          <button
            type="button"
            onClick={() => handleOAuth("github")}
            className="rounded-lg border border-zinc-300 dark:border-[#222222] bg-white dark:bg-black hover:bg-zinc-100 dark:hover:bg-[#161616] py-2.5 text-xs font-medium transition-colors"
          >
            GitHub
          </button>
        </div>
      </div>
    </div>
  );
}
