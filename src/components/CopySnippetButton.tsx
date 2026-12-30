"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopySnippetButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    navigator.vibrate?.(8);
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#0A0A0A] hover:bg-[#141414] px-2.5 py-1.5 text-[11px] font-sans font-medium text-[#A1A1AA] hover:text-white shrink-0 transition-colors"
      aria-label="Copy curl command"
    >
      {copied ? (
        <>
          <Check className="w-3 h-3 text-[#10B981]" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="w-3 h-3" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}
