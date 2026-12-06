import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "emerald"
  | "cyan"
  | "violet"
  | "amber"
  | "rose";

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-800/80 text-slate-300 border-slate-700/80",
  emerald: "bg-emerald-500/12 text-emerald-300 border-emerald-500/30",
  cyan: "bg-cyan-500/12 text-cyan-300 border-cyan-500/30",
  violet: "bg-violet-500/12 text-violet-300 border-violet-500/30",
  amber: "bg-amber-500/12 text-amber-300 border-amber-500/30",
  rose: "bg-rose-500/12 text-rose-300 border-rose-500/30",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-400",
  emerald: "bg-emerald-400",
  cyan: "bg-cyan-400",
  violet: "bg-violet-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
};

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot ? (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[tone]}`}
          aria-hidden="true"
        />
      ) : null}
      {children}
    </span>
  );
}
