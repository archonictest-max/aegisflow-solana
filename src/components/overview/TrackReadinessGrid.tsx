import Link from "next/link";
import { CheckCircle2, AlertCircle, CircleDashed, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import type { TrackReadiness, TrackId } from "@/lib/types";

const TRACK_META: Record<
  TrackId,
  {
    accent: "emerald" | "cyan" | "violet";
    barColor: string;
    href: string;
    linkLabel: string;
  }
> = {
  main: {
    accent: "emerald",
    barColor: "bg-emerald-500",
    href: "/mandates",
    linkLabel: "Guardrails",
  },
  multihopper: {
    accent: "cyan",
    barColor: "bg-cyan-500",
    href: "/router",
    linkLabel: "DAG Studio",
  },
  acedatacloud: {
    accent: "violet",
    barColor: "bg-violet-500",
    href: "/intel",
    linkLabel: "Intel Studio",
  },
};

function statusTone(status: TrackReadiness["status"]): BadgeTone {
  if (status === "ready") return "emerald";
  if (status === "partial") return "amber";
  return "rose";
}

function statusLabel(status: TrackReadiness["status"], isDemo: boolean): string {
  if (status === "ready") return isDemo ? "Demo Ready" : "Verified Ready";
  if (status === "partial") return "In Progress";
  return "Needs Proof";
}

interface TrackReadinessGridProps {
  tracks: TrackReadiness[];
  isDemo?: boolean;
}

export function TrackReadinessGrid({
  tracks,
  isDemo = true,
}: TrackReadinessGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {tracks.map((track) => {
        const meta = TRACK_META[track.track];
        const passedCount = track.checks.filter((c) => c.passed).length;
        return (
          <Card
            key={track.track}
            accent={meta.accent}
            padding="md"
            className="flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] font-semibold text-[#94A3B8]">
                    {track.prizePoolLabel}
                  </div>
                  <h3 className="mt-0.5 truncate text-sm font-semibold text-[#F1F5F9]">
                    {track.name}
                  </h3>
                </div>
                <Badge tone={statusTone(track.status)} dot>
                  {statusLabel(track.status, isDemo)}
                </Badge>
              </div>

              <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                Target EV:{" "}
                <span className="text-slate-200">{track.targetCategory}</span>
              </p>

              {/* Score bar */}
              <div className="mt-3.5">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-[#94A3B8]">
                    Checklist ({passedCount}/{track.checks.length})
                  </span>
                  <span className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                    {track.score}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${meta.barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, track.score))}%` }}
                  />
                </div>
              </div>

              {/* Compact Checks */}
              <ul className="mt-3.5 space-y-1.5 text-[11px]">
                {track.checks.slice(0, 4).map((check) => (
                  <li
                    key={check.id}
                    className="flex items-start gap-2 text-slate-300"
                    title={check.detail}
                  >
                    {check.passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : check.required ? (
                      <AlertCircle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <CircleDashed
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500"
                        aria-hidden="true"
                      />
                    )}
                    <span className="leading-snug">{check.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B] pt-3">
              <div className="flex flex-wrap gap-1">
                {track.requiredHandles.map((handle) => {
                  const matched = track.matchedHandles.includes(handle);
                  return (
                    <span
                      key={handle}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        matched
                          ? "bg-emerald-500/12 text-emerald-300"
                          : "bg-slate-800/90 text-slate-400"
                      }`}
                    >
                      {handle}
                    </span>
                  );
                })}
              </div>
              <Link
                href={meta.href}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
              >
                <span>{meta.linkLabel}</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
