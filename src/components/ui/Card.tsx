import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  accent?: "none" | "emerald" | "cyan" | "violet" | "amber" | "rose";
  padding?: "none" | "sm" | "md" | "lg";
}

const ACCENT_TOP_BORDER: Record<NonNullable<CardProps["accent"]>, string> = {
  none: "",
  emerald: "border-t-2 border-t-emerald-500/70",
  cyan: "border-t-2 border-t-cyan-500/70",
  violet: "border-t-2 border-t-violet-500/70",
  amber: "border-t-2 border-t-amber-500/70",
  rose: "border-t-2 border-t-rose-500/70",
};

const PADDING_CLASS: Record<NonNullable<CardProps["padding"]>, string> = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  children,
  className = "",
  accent = "none",
  padding = "md",
}: CardProps) {
  return (
    <section
      className={`surface-card min-w-0 rounded-xl ${ACCENT_TOP_BORDER[accent]} ${PADDING_CLASS[padding]} ${className}`}
    >
      {children}
    </section>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({
  title,
  subtitle,
  badge,
  action,
  className = "",
}: CardHeaderProps) {
  return (
    <div
      className={`mb-4 flex flex-wrap items-start justify-between gap-3 ${className}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-[#F1F5F9] sm:text-base">
            {title}
          </h2>
          {badge}
        </div>
        {subtitle ? (
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
