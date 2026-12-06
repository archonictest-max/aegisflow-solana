import Link from "next/link";
import { Radio, ShieldAlert, ArrowUpRight } from "lucide-react";
import type { DataMode } from "@/lib/types";

interface ModeBannerProps {
  mode?: DataMode;
  message?: string;
  compact?: boolean;
}

export function ModeBanner({
  mode = "demo",
  message,
  compact = false,
}: ModeBannerProps) {
  const isLive = mode === "live";

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 ${
        compact ? "py-2 text-xs" : "py-2.5 text-xs sm:text-[13px]"
      } ${
        isLive
          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
          : "border-amber-500/30 bg-amber-500/8 text-amber-100"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
            isLive
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-amber-500/20 text-amber-300"
          }`}
          aria-hidden="true"
        >
          {isLive ? (
            <Radio className="h-3 w-3" />
          ) : (
            <ShieldAlert className="h-3 w-3" />
          )}
        </span>
        <div className="min-w-0 leading-snug">
          <span
            className={`mr-2 inline-flex rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
              isLive
                ? "bg-emerald-500/25 text-emerald-200"
                : "bg-amber-500/20 text-amber-200"
            }`}
          >
            {isLive ? "Live Mainnet Read-Only RPC" : "Demo Preset Mode"}
          </span>
          <span className="text-slate-300">
            {message ??
              (isLive
                ? "Verified against Solana mainnet-beta via server-side HTTPS JSON-RPC. Zero private keys are ever requested or stored."
                : "Displaying deterministic sample presets for architecture evaluation. Connect live mainnet proofs & paid Ace receipts in Verifier before Dec 24, 2026.")}
          </span>
        </div>
      </div>

      {!isLive ? (
        <Link
          href="/verify"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
        >
          <span>Run Live Verify</span>
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
