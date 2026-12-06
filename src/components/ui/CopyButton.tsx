"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  size?: "xs" | "sm";
  variant?: "ghost" | "emerald" | "cyan" | "violet";
  className?: string;
}

const VARIANT_CLASSES: Record<
  NonNullable<CopyButtonProps["variant"]>,
  string
> = {
  ghost:
    "border-[#1E293B] bg-[#090F1B] text-slate-200 hover:border-slate-600 hover:bg-slate-800/80",
  emerald:
    "border-emerald-500/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20",
  cyan: "border-cyan-500/35 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20",
  violet:
    "border-violet-500/35 bg-violet-500/12 text-violet-200 hover:bg-violet-500/20",
};

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  size = "sm",
  variant = "ghost",
  className = "",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-HTTPS clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  }

  const sizeClass =
    size === "xs" ? "px-2 py-1 text-[11px] gap-1" : "px-3 py-1.5 text-xs gap-1.5";

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg border font-medium transition-colors whitespace-nowrap ${sizeClass} ${
        copied
          ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
          : VARIANT_CLASSES[variant]
      } ${className}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
