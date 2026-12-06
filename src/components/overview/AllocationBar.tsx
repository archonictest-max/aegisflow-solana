import { Badge } from "@/components/ui/Badge";
import type { AllocationPlan } from "@/lib/types";
import { formatBps, formatUsdc } from "@/lib/format";

interface AllocationBarProps {
  plan: AllocationPlan;
}

const SLICE_FALLBACK_COLORS: Record<string, string> = {
  kamino_yield: "#10B981",
  spot_dca: "#06B6D4",
  sol_gas: "#F59E0B",
  routing_reserve: "#8B5CF6",
};

export function AllocationBar({ plan }: AllocationBarProps) {
  const conserved = plan.allocatedMicroUsdc === plan.totalCapitalMicroUsdc;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-[#F1F5F9] tabular-nums">
            {formatUsdc(plan.totalCapitalMicroUsdc)}
          </span>
          <span className="text-[#64748B]">·</span>
          <span className="text-[#94A3B8]">
            Regime:{" "}
            <strong className="font-semibold text-slate-200 capitalize">
              {plan.regime}
            </strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={plan.meetsBountyMinimum ? "emerald" : "amber"} dot>
            {plan.meetsBountyMinimum ? "≥ 20 USDC Qualified" : "Below 20 USDC Min"}
          </Badge>
          <Badge tone={conserved ? "cyan" : "rose"}>
            {conserved
              ? `Exact Conservation (${plan.allocatedMicroUsdc.toLocaleString()} µUSDC)`
              : "Mismatch"}
          </Badge>
        </div>
      </div>

      {/* Stacked Allocation Bar */}
      <div
        className="flex h-4 w-full overflow-hidden rounded-full border border-[#1E293B] bg-[#070B12]"
        role="img"
        aria-label={`Capital allocation bar totaling ${formatUsdc(plan.totalCapitalMicroUsdc)}`}
      >
        {plan.slices.map((slice) => {
          const widthPct = (slice.targetBps / 10_000) * 100;
          const color =
            slice.color || SLICE_FALLBACK_COLORS[slice.id] || "#10B981";
          return (
            <div
              key={slice.id}
              style={{ width: `${widthPct}%`, backgroundColor: color }}
              title={`${slice.label}: ${formatUsdc(slice.amountMicroUsdc)} (${formatBps(slice.targetBps)})`}
              className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
            />
          );
        })}
      </div>

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {plan.slices.map((slice) => {
          const color =
            slice.color || SLICE_FALLBACK_COLORS[slice.id] || "#10B981";
          return (
            <div
              key={slice.id}
              className="min-w-0 rounded-xl border border-[#1E293B] bg-[#090F1B] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-xs font-medium text-[#F1F5F9]">
                    {slice.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-300 tabular-nums">
                  {formatBps(slice.targetBps, 0)}
                </span>
              </div>
              <div className="mt-2 font-mono text-base font-semibold text-[#F1F5F9] tabular-nums">
                {formatUsdc(slice.amountMicroUsdc)}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] text-[#64748B]">
                <span className="font-mono uppercase">{slice.protocol}</span>
                <span className="font-mono tabular-nums">
                  {slice.amountMicroUsdc.toLocaleString()} µ
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
