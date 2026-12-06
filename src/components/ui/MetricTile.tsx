import type { ReactNode } from "react";

interface MetricTileProps {
  label: string;
  value: string;
  sublabel?: string;
  icon?: ReactNode;
  tone?: "default" | "emerald" | "cyan" | "violet" | "amber" | "rose";
  className?: string;
}

const VALUE_TONE: Record<NonNullable<MetricTileProps["tone"]>, string> = {
  default: "text-[#F1F5F9]",
  emerald: "text-emerald-400",
  cyan: "text-cyan-300",
  violet: "text-violet-300",
  amber: "text-amber-300",
  rose: "text-rose-400",
};

const ICON_BG: Record<NonNullable<MetricTileProps["tone"]>, string> = {
  default: "bg-slate-800/80 text-slate-300 border-slate-700/60",
  emerald: "bg-emerald-500/12 text-emerald-400 border-emerald-500/25",
  cyan: "bg-cyan-500/12 text-cyan-400 border-cyan-500/25",
  violet: "bg-violet-500/12 text-violet-400 border-violet-500/25",
  amber: "bg-amber-500/12 text-amber-400 border-amber-500/25",
  rose: "bg-rose-500/12 text-rose-400 border-rose-500/25",
};

export function MetricTile({
  label,
  value,
  sublabel,
  icon,
  tone = "default",
  className = "",
}: MetricTileProps) {
  return (
    <div
      className={`min-w-0 rounded-xl border border-[#1E293B] bg-[#090F1B]/90 p-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium tracking-wider text-[#94A3B8] uppercase">
          {label}
        </span>
        {icon ? (
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${ICON_BG[tone]}`}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div
        className={`mt-2 truncate font-mono text-lg font-semibold tracking-tight tabular-nums sm:text-xl ${VALUE_TONE[tone]}`}
      >
        {value}
      </div>
      {sublabel ? (
        <p className="mt-1 truncate text-[11px] text-[#64748B]">{sublabel}</p>
      ) : null}
    </div>
  );
}
