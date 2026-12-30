"use client";

import { useEffect, useRef, useState } from "react";

interface DuhookLoaderProps {
  /** Whether loading is currently active. Defaults to true (e.g. Next.js loading.tsx). */
  active?: boolean;
  /** Delay before showing loader to prevent flicker on fast loads. */
  delayMs?: number;
  /** Minimum time loader stays visible once shown. */
  minDisplayMs?: number;
  /** Called once the loader has finished its minimum display time and unmounted. */
  onDone?: () => void;
}

export default function DuhookLoader({
  active = true,
  delayMs = 150,
  minDisplayMs = 250,
  onDone,
}: DuhookLoaderProps) {
  const [visible, setVisible] = useState(false);
  const shownAtRef = useRef<number | null>(null);

  useEffect(() => {
    let delayTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    if (active) {
      delayTimer = setTimeout(() => {
        shownAtRef.current = Date.now();
        setVisible(true);
      }, delayMs);
    } else if (shownAtRef.current !== null) {
      const elapsed = Date.now() - shownAtRef.current;
      const remaining = Math.max(0, minDisplayMs - elapsed);
      hideTimer = setTimeout(() => {
        shownAtRef.current = null;
        setVisible(false);
        onDone?.();
      }, remaining);
    } else {
      onDone?.();
    }

    return () => {
      if (delayTimer) clearTimeout(delayTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [active, delayMs, minDisplayMs, onDone]);

  if (!visible) {
    return active ? <div className="min-h-dvh bg-black" /> : null;
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black min-h-dvh"
      aria-label="Loading Duhook"
      role="status"
    >
      <div
        className="relative grid place-items-center w-16 h-16 min-[400px]:w-[76px] min-[400px]:h-[76px] rounded-[20px]"
        style={{
          background:
            "radial-gradient(circle at 50% 25%, rgba(16, 185, 129, 0.14), rgba(10, 10, 10, 0.96) 65%)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <svg
          className="relative z-[2] w-[34px] h-[34px] min-[400px]:w-[38px] min-[400px]:h-[38px]"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <line
            x1="30"
            y1="32"
            x2="47"
            y2="32"
            stroke="#10B981"
            strokeWidth="3.5"
            strokeLinecap="butt"
            className="duhook-hook-line"
          />
          <path
            d="M18 17.5H30C39.3888 17.5 47 23.9919 47 32C47 40.0081 39.3888 46.5 30 46.5H18V17.5Z"
            stroke="#FCFDFF"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="30" cy="32" r="5" fill="#10B981" className="duhook-hook-dot" />
        </svg>
      </div>
    </div>
  );
}
