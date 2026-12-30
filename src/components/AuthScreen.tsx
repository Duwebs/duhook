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
            "Account created. Check your email to confirm, or sign in."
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
    <div className="min-h-screen flex items-center justify-center px-5 py-10 bg-black text-white">
      <div className="w-full max-w-sm rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-7 shadow-2xl">
        <div className="mb-7">
          <div className="flex items-center gap-2.5">
            <img
              src="/duhook-logo.svg"
              alt="Duhook"
              width={26}
              height={26}
              className="rounded-lg"
            />
            <h1
              style={{ fontFamily: "var(--font-instrument-serif), serif" }}
              className="text-3xl font-normal tracking-tight text-white"
            >
              Duhook
            </h1>
          </div>
          <p className="text-xs text-[#8E8E93] mt-2">
            Serverless Telegram bot &amp; webhook control plane.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#141414] border border-[#1F1F1F] mb-6 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`py-2 rounded-lg transition-colors ${
              mode === "login"
                ? "bg-[#262626] text-white"
                : "text-[#8E8E93] hover:text-white"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`py-2 rounded-lg transition-colors ${
              mode === "signup"
                ? "bg-[#262626] text-white"
                : "text-[#8E8E93] hover:text-white"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-xs text-zinc-200 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#1F1F1F] bg-black pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#1F1F1F] bg-black pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold py-2.5 text-sm transition-colors mt-1"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Continue to Dashboard"
              : "Create Account"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="my-6 flex items-center gap-3 text-[11px] text-[#52525B]">
          <div className="h-px flex-1 bg-[#1F1F1F]" />
          <span>or</span>
          <div className="h-px flex-1 bg-[#1F1F1F]" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleOAuth("google")}
            className="rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] py-2.5 text-xs font-medium text-white transition-colors"
          >
            Google
          </button>
          <button
            type="button"
            onClick={() => handleOAuth("github")}
            className="rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] py-2.5 text-xs font-medium text-white transition-colors"
          >
            GitHub
          </button>
        </div>
      </div>
    </div>
  );
}
