"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { Lock, Mail, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import DuhookMark from "./DuhookMark";

interface AuthScreenProps {
  onAuthenticated: () => void;
}

type LoadingAction = "email" | "google" | "github" | "reset" | null;

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingAction, setLoadingAction] = useState<LoadingAction>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const oauthTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isBusy = loadingAction !== null;

  useEffect(() => {
    const resetOAuthLoading = () => {
      if (oauthTimerRef.current) {
        clearTimeout(oauthTimerRef.current);
        oauthTimerRef.current = null;
      }
      setLoadingAction((prev) =>
        prev === "google" || prev === "github" ? null : prev
      );
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        resetOAuthLoading();
      } else {
        resetOAuthLoading();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        resetOAuthLoading();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (oauthTimerRef.current) {
        clearTimeout(oauthTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.replace(/^#/, "")
    );
    const oauthErr =
      params.get("error_description") ||
      params.get("error") ||
      hashParams.get("error_description") ||
      hashParams.get("error");
    if (oauthErr) {
      setError(
        oauthErr.toLowerCase().includes("access_denied")
          ? "Sign-in was cancelled. Please try again."
          : oauthErr
      );
    }
  }, []);

  const formatAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : "Authentication failed";
    const lower = raw.toLowerCase();
    if (lower.includes("invalid login credentials")) {
      return "Invalid email or password.";
    }
    if (lower.includes("rate limit") || lower.includes("too many requests")) {
      return "Too many attempts. Please wait a moment and try again.";
    }
    return raw;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    navigator.vibrate?.(10);
    setLoadingAction("email");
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
      setError(formatAuthError(err));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email address first to reset your password.");
      return;
    }
    navigator.vibrate?.(8);
    setLoadingAction("reset");
    setError(null);
    setMessage(null);
    const redirectUrl =
      window.location.hostname === "localhost"
        ? `${window.location.origin}/dashboard`
        : "https://duhook.vercel.app/dashboard";
    try {
      const { error: resetErr } =
        await getSupabaseBrowser().auth.resetPasswordForEmail(trimmed, {
          redirectTo: redirectUrl,
        });
      if (resetErr) throw resetErr;
      setMessage("Password reset link sent. Check your inbox.");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleOAuth = async (provider: "github" | "google") => {
    navigator.vibrate?.(10);
    setLoadingAction(provider);
    setError(null);
    setMessage(null);

    if (oauthTimerRef.current) {
      clearTimeout(oauthTimerRef.current);
    }
    oauthTimerRef.current = setTimeout(() => {
      setLoadingAction((prev) => (prev === provider ? null : prev));
      oauthTimerRef.current = null;
    }, 10000);

    if (provider === "google") {
      window.location.href = "/api/auth/google";
      return;
    }

    const redirectUrl =
      window.location.hostname === "localhost"
        ? `${window.location.origin}/dashboard`
        : "https://duhook.vercel.app/dashboard";

    const { error: oauthErr } = await getSupabaseBrowser().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectUrl,
      },
    });
    if (oauthErr) {
      if (oauthTimerRef.current) {
        clearTimeout(oauthTimerRef.current);
        oauthTimerRef.current = null;
      }
      setError(formatAuthError(oauthErr));
      setLoadingAction(null);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-5 py-10 bg-black text-white overflow-x-hidden">
      <div className="relative w-full max-w-sm">
        {/* Grounded radial emerald ambient glow behind auth card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[130%] h-[260px] z-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 50% 35%, rgba(16, 185, 129, 0.34), rgba(5, 150, 105, 0.14) 52%, transparent 78%)",
            filter: "blur(44px)",
          }}
        />
        <div className="relative z-10 w-full rounded-2xl border border-[#1F1F1F] bg-[#0A0A0A] p-7 shadow-2xl overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.09), transparent)",
            }}
          />

          <div className="mb-7">
            <div className="flex items-center gap-2">
              <DuhookMark size={30} />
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
              disabled={isBusy}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`py-2 rounded-lg transition-colors disabled:opacity-50 ${
                mode === "login"
                  ? "bg-[#262626] text-white"
                  : "text-[#8E8E93] hover:text-white"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`py-2 rounded-lg transition-colors disabled:opacity-50 ${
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
                  disabled={isBusy}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#1F1F1F] bg-black pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] disabled:opacity-50 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#A1A1AA]">
                  Password
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleForgotPassword}
                    className="text-xs text-neutral-500 hover:text-neutral-400 disabled:opacity-50 transition-colors"
                  >
                    {loadingAction === "reset"
                      ? "Sending..."
                      : "Forgot password?"}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  disabled={isBusy}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#1F1F1F] bg-black pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-[#52525B] focus:outline-none focus:border-[#3F3F46] disabled:opacity-50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-400 transition-colors"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-black font-semibold text-sm transition-colors mt-1"
            >
              {loadingAction === "email" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>
                    {mode === "login" ? "Signing in..." : "Creating account..."}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {mode === "login"
                      ? "Continue to Dashboard"
                      : "Create Account"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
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
              disabled={isBusy}
              onClick={() => handleOAuth("google")}
              className="h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] disabled:opacity-50 text-xs font-medium text-white transition-colors"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="#E5E5E5"
                aria-hidden="true"
              >
                <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
              </svg>
              <span>Google</span>
              {loadingAction === "google" && (
                <svg
                  className="w-3.5 h-3.5 animate-spin text-[#E5E5E5]"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 3a9 9 0 1 1-9 9"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleOAuth("github")}
              className="h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[#262626] bg-[#141414] hover:bg-[#1C1C1C] disabled:opacity-50 text-xs font-medium text-white transition-colors"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="#E5E5E5"
                aria-hidden="true"
              >
                <path d="M12 2C6.475 2 2 6.475 2 12a9.994 9.994 0 0 0 6.838 9.488c.5.087.687-.213.687-.476 0-.237-.013-1.024-.013-1.862-2.512.463-3.162-.612-3.362-1.175-.113-.288-.6-1.175-1.025-1.413-.35-.187-.85-.65-.013-.662.788-.013 1.35.725 1.538 1.025.9 1.512 2.338 1.087 2.912.825.088-.65.35-1.087.638-1.337-2.225-.25-4.55-1.113-4.55-4.938 0-1.088.387-1.987 1.025-2.688-.1-.25-.45-1.275.1-2.65 0 0 .837-.262 2.75 1.026a9.28 9.28 0 0 1 2.5-.338c.85 0 1.7.112 2.5.337 1.912-1.3 2.75-1.024 2.75-1.024.55 1.375.2 2.4.1 2.65.637.7 1.025 1.587 1.025 2.687 0 3.838-2.337 4.688-4.562 4.938.362.312.675.912.675 1.85 0 1.337-.013 2.412-.013 2.75 0 .262.188.574.688.474A10.016 10.016 0 0 0 22 12c0-5.525-4.475-10-10-10Z" />
              </svg>
              <span>GitHub</span>
              {loadingAction === "github" && (
                <svg
                  className="w-3.5 h-3.5 animate-spin text-[#E5E5E5]"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 3a9 9 0 1 1-9 9"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="text-xs text-[#737373] text-center mt-6 space-y-2">
        <div>
          By continuing, you agree to our{" "}
          <Link
            href="/terms"
            className="text-neutral-400 no-underline hover:underline focus:underline transition-colors"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="text-neutral-400 no-underline hover:underline focus:underline transition-colors"
          >
            Privacy Policy
          </Link>
          .
        </div>
        <div>
          <a
            href="mailto:support@duhook.vercel.app"
            className="inline-flex items-center justify-center gap-1.5 text-[#737373] no-underline hover:text-[#D4D4D4] transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
              <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
            <span>Need help? Contact Support</span>
          </a>
        </div>
      </div>
    </div>
  );
}
