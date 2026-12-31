"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { APP_VERSION } from "@/lib/version";

const CHANGELOG_ITEMS = [
  "Multi-tenant Python runner with dynamic ports & isolated /b/{bot_id} proxy routes",
  "Guarded GitHub push auto-restart (/deploy/github) with 20s health check & auto-rollback",
  "Vercel-style Environment (.env) modal with Secret/Config toggles, .env import & auto setWebhook",
  "GitHub repo picker with public-repo clone fallback & OAuth account bot recovery",
  "Live Python runner logs (5s auto-refresh) & matte-black UI across Landing, Dashboard, and /about",
];

export default function VersionBadge() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-full border border-white/[0.08] bg-[#050505] px-2.5 py-0.5 text-[11px] font-mono text-[#737373] hover:text-zinc-300 hover:border-white/20 transition-colors"
        title="View changelog"
      >
        {APP_VERSION}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-3"
          onClick={() => setOpen(false)}
        >
          <div
            className="animate-modal-in relative w-[calc(100%-24px)] max-w-sm rounded-2xl border border-white/[0.09] bg-[#070707] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <h2
                  style={{ fontFamily: "var(--font-inter), sans-serif" }}
                  className="text-sm font-semibold tracking-tight text-white"
                >
                  What&apos;s new
                </h2>
                <span className="rounded-full border border-white/[0.08] bg-[#050505] px-2 py-0.5 text-[10px] font-mono text-[#8E8E93]">
                  {APP_VERSION}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 -mr-1 rounded-lg text-[#8E8E93] hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Close changelog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="px-4 py-3 space-y-2 text-xs text-[#A1A1AA] leading-relaxed">
              {CHANGELOG_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-[#10B981] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
