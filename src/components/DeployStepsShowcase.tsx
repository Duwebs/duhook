"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "Connect Repo or ZIP",
    desc: "Pick a GitHub repo or upload a .zip bundle with your @BotFather token.",
    activeNode: 0,
    trace: "POST /api/runner -> git clone --depth 1 -> PORT=8000 allocated",
    badge: "Source Ready",
  },
  {
    num: "02",
    title: "Configure .env & Webhook",
    desc: "Import or paste Secret/Config variables—ports and webhooks wire up on save.",
    activeNode: 1,
    trace:
      "X-Telegram-Bot-Api-Secret-Token verified -> setWebhook (/b/{bot_id}/webhook/telegram)",
    badge: "Webhook Armed",
  },
  {
    num: "03",
    title: "Monitor & Stream",
    desc: "Watch live Python logs, webhook pings, and Range-ready streaming routes.",
    activeNode: 2,
    trace:
      "GET /b/{bot_id}/s/{token} -> 206 Partial Content (Range: bytes=0-)",
    badge: "200 / 206 Live",
  },
];

const PIPELINE_NODES = [
  "Webhook",
  "Runner :8000",
  "Range Stream /s/{token}",
];

export default function DeployStepsShowcase() {
  const [activeStep, setActiveStep] = useState(0);
  const [userPinned, setUserPinned] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || userPinned || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const ratio = entry.intersectionRatio;
            if (ratio > 0.65) {
              setActiveStep((prev) => (prev < 2 ? prev : prev));
            }
          }
        }
      },
      { threshold: [0.25, 0.65] }
    );

    observer.observe(el);

    const onScroll = () => {
      if (userPinned || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.top < vh * 0.85 && rect.bottom > 0) {
        const progress = Math.min(
          1,
          Math.max(0, (vh * 0.72 - rect.top) / Math.max(220, rect.height))
        );
        const nextIdx = progress > 0.66 ? 2 : progress > 0.33 ? 1 : 0;
        setActiveStep(nextIdx);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [userPinned]);

  const current = STEPS[activeStep];
  const progressPct = ((activeStep + 1) / STEPS.length) * 100;

  return (
    <div ref={containerRef} className="mt-6 space-y-4">
      {/* Emerald progress track */}
      <div className="h-[2px] w-full rounded-full bg-white/[0.07] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background: "linear-gradient(90deg, #10B981, #34D399)",
          }}
        />
      </div>

      {/* Interactive 01 / 02 / 03 cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono text-xs">
        {STEPS.map((step, idx) => {
          const isActive = idx === activeStep;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => {
                setUserPinned(true);
                setActiveStep(idx);
              }}
              className={`text-left rounded-xl border p-4 transition-all duration-200 ${
                isActive
                  ? "border-[#10B981]/45 bg-[#10B981]/[0.05] shadow-[0_0_24px_-12px_rgba(16,185,129,0.45)]"
                  : "border-white/[0.08] bg-[#0a0a0c] hover:border-white/[0.18]"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={
                    isActive ? "text-[#10B981] font-semibold" : "text-[#888e90]"
                  }
                >
                  {step.num}
                </span>
                {isActive && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-[#10B981]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                    Active
                  </span>
                )}
              </div>
              <div className="text-sm font-sans font-semibold text-[#fcfdff]">
                {step.title}
              </div>
              <p className="mt-1 text-[#a1a4a5] font-sans leading-relaxed">
                {step.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Compact Live Routing Preview */}
      <div className="rounded-xl border border-white/[0.08] bg-[#050505] p-3.5 font-mono text-[11px] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {PIPELINE_NODES.map((node, idx) => {
              const activeNode = idx === current.activeNode;
              const passed = idx < current.activeNode;
              return (
                <div key={node} className="flex items-center gap-1.5">
                  <span
                    className={`rounded-md border px-2 py-0.5 transition-colors ${
                      activeNode
                        ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]"
                        : passed
                        ? "border-white/[0.12] bg-[#0a0a0c] text-zinc-300"
                        : "border-white/[0.06] bg-black text-[#737373]"
                    }`}
                  >
                    {node}
                  </span>
                  {idx < PIPELINE_NODES.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-[#52525B]" />
                  )}
                </div>
              );
            })}
          </div>
          <span className="text-[10px] text-[#10B981]">{current.badge}</span>
        </div>
        <div className="text-[#A1A1AA] truncate">{current.trace}</div>
      </div>
    </div>
  );
}
