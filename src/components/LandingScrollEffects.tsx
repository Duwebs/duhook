"use client";

import { useEffect, useState } from "react";

export default function LandingScrollEffects() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (window.location.hash.includes("access_token=")) {
      window.location.replace(`/dashboard${window.location.hash}`);
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const revealEls = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]")
    );

    let observer: IntersectionObserver | null = null;
    if (reducedMotion) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    } else if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12 }
      );
      revealEls.forEach((el) => observer?.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    }

    const previewEl = document.querySelector<HTMLElement>(
      "[data-preview-parallax]"
    );

    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      setProgress(pct);

      if (previewEl && !reducedMotion) {
        const offset = Math.min(16, Math.max(0, window.scrollY * 0.035));
        previewEl.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 right-0 z-50 h-[1.5px] bg-transparent"
    >
      <div
        className="h-full w-full origin-left"
        style={{
          transform: `scaleX(${progress})`,
          background: "linear-gradient(90deg, #10B981, #34D399)",
        }}
      />
    </div>
  );
}
