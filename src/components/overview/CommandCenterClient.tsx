"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ExternalLink,
  GitBranch,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Verified,
  CheckCircle2,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { MetricTile } from "@/components/ui/MetricTile";
import { DownloadDiagramPngButton } from "@/components/ui/DownloadDiagramPngButton";
import { AgentTopologySvg } from "@/components/overview/AgentTopologySvg";
import { TrackReadinessGrid } from "@/components/overview/TrackReadinessGrid";
import { AllocationBar } from "@/components/overview/AllocationBar";
import type {
  ComplianceAuditReport,
  DagValidationResult,
  MarketRegime,
  TrackReadiness,
} from "@/lib/types";
import { CAPITAL_PRESETS } from "@/lib/presets";
import { computeAllocationPlan } from "@/lib/engine";
import { formatUsdc } from "@/lib/format";

type PresetKey = "lean20" | "balanced30" | "enhanced50";

interface CommandCenterClientProps {
  demoTracks: TrackReadiness[];
  demoDagResult: DagValidationResult;
  demoCompliance: ComplianceAuditReport;
  overallDemoScore: number;
  simFinalValueMicroUsdc: number;
  simYieldMicroUsdc: number;
  simRoutes: number;
  aceQualifyingCount: number;
}

const REGIMES: { id: MarketRegime; label: string }[] = [
  { id: "defensive", label: "Defensive (70/10)" },
  { id: "balanced", label: "Balanced (60/20)" },
  { id: "opportunistic", label: "Opportunistic (45/35)" },
];

export function CommandCenterClient({
  demoTracks,
  demoDagResult,
  demoCompliance,
  overallDemoScore,
  simFinalValueMicroUsdc,
  simYieldMicroUsdc,
  simRoutes,
  aceQualifyingCount,
}: CommandCenterClientProps) {
  const [presetKey, setPresetKey] = useState<PresetKey>("balanced30");
  const [regime, setRegime] = useState<MarketRegime>("balanced");
  const [diagramMissing, setDiagramMissing] = useState(false);

  const activePreset = CAPITAL_PRESETS[presetKey];
  const effectivePolicy = useMemo(
    () => ({ ...activePreset.policy, regime }),
    [activePreset.policy, regime]
  );
  const allocationPlan = useMemo(
    () => computeAllocationPlan(effectivePolicy.totalCapitalMicroUsdc, regime),
    [effectivePolicy.totalCapitalMicroUsdc, regime]
  );

  return (
    <div className="space-y-6">
      <ModeBanner mode="demo" />

      {/* Institutional Hero Header */}
      <div className="surface-card relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-500/8 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="emerald" dot>
                OOBE Protocol · Steve Capital Challenge
              </Badge>
              <Badge tone="cyan">Non-Circular DAG Verified</Badge>
              <Badge tone="violet">Ace Data Cloud 6-Step MCP</Badge>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-3xl lg:text-4xl">
              Autonomous Solana Micro-Treasury &amp; Routing Sentinel
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">
              Engineered for lean 20–50 USDC capital preservation, deterministic
              mandate enforcement, TRM-screened one-way MultiHopper vault splits,
              and paid multimedia Ace Data Cloud intelligence — targeting all 3
              bounty tracks before{" "}
              <span className="font-mono text-slate-200">
                Dec 24, 2026 22:59 UTC
              </span>
              .
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link
              href="/verify"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/15 transition-colors hover:bg-emerald-400"
            >
              <Verified className="h-4 w-4" aria-hidden="true" />
              <span>Verify Mainnet Proofs</span>
            </Link>
            <Link
              href="/mandates"
              className="inline-flex items-center gap-2 rounded-xl border border-[#2C3B52] bg-[#090F1B] px-4 py-2.5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-slate-500 hover:bg-slate-800/80"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Test Action Gate</span>
            </Link>
            <Link
              href="/playbook"
              className="inline-flex items-center gap-2 rounded-xl border border-[#2C3B52] bg-[#090F1B] px-4 py-2.5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-slate-500 hover:bg-slate-800/80"
            >
              <span>Deploy Kit</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Hero KPI Strip */}
        <div className="relative mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricTile
            label="Total Prize Pool"
            value="$500"
            sublabel="250 Main · 125 MH · $125 Ace"
            tone="emerald"
            icon={<Trophy className="h-4 w-4" />}
          />
          <MetricTile
            label="Demo Track Readiness"
            value={`${overallDemoScore}%`}
            sublabel={`Compliance score ${demoCompliance.score}/100`}
            tone="cyan"
            icon={<ShieldCheck className="h-4 w-4" />}
          />
          <MetricTile
            label="18d Balanced Projection"
            value={formatUsdc(simFinalValueMicroUsdc)}
            sublabel={`+${formatUsdc(simYieldMicroUsdc)} Kamino · ${simRoutes} routes`}
            tone="default"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <MetricTile
            label="Ace Paid Briefings"
            value={`${aceQualifyingCount} / 5`}
            sublabel="Demo dataset · distinct paid"
            tone="violet"
            icon={<Sparkles className="h-4 w-4" />}
          />
        </div>
      </div>

      {/* 3-Track Readiness Grid */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#F1F5F9]">
              3-Track Bounty Readiness Scorecard
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Evaluated with deterministic Superteam Earn rule checks on the demo
              evidence bundle. Replace with live proofs in{" "}
              <Link href="/verify" className="text-emerald-400 underline">
                /verify
              </Link>
              .
            </p>
          </div>
          <Badge tone="emerald" dot>
            {demoDagResult.isAcyclic
              ? `Zero-Cycle DAG · ${demoDagResult.completedRouteCount} One-Way Routes`
              : "Cycle Detected"}
          </Badge>
        </div>
        <TrackReadinessGrid tracks={demoTracks} isDemo />
      </div>

      {/* Interactive 4-Agent Topology */}
      <Card>
        <CardHeader
          title="Interactive 4-Agent Hierarchy"
          subtitle="AegisFlow delegates specialist execution from a single user-controlled Commander vault inside Steve Capital."
          badge={<Badge tone="emerald">Steve Capital Multi-Agent</Badge>}
        />
        <AgentTopologySvg policy={effectivePolicy} />
      </Card>

      {/* Quick-Switch Lean Capital Allocation */}
      <Card>
        <CardHeader
          title="Deterministic Micro-USDC Capital Allocator"
          subtitle="Integer micro-USDC math (1 USDC = 1,000,000 µUSDC) with rounding remainder assigned to Kamino Yield Core."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-0.5"
                role="group"
                aria-label="Capital presets"
              >
                {(["lean20", "balanced30", "enhanced50"] as PresetKey[]).map(
                  (key) => {
                    const p = CAPITAL_PRESETS[key];
                    const active = key === presetKey;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPresetKey(key)}
                        className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                          active
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "text-[#94A3B8] hover:text-white"
                        }`}
                      >
                        {formatUsdc(p.policy.totalCapitalMicroUsdc, 0)}
                      </button>
                    );
                  }
                )}
              </div>

              <div
                className="inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-0.5"
                role="group"
                aria-label="Market regime"
              >
                {REGIMES.map((r) => {
                  const active = r.id === regime;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRegime(r.id)}
                      className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-cyan-500/20 text-cyan-200"
                          : "text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      {r.id.charAt(0).toUpperCase() + r.id.slice(1)}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />
        <AllocationBar plan={allocationPlan} />
      </Card>

      {/* Bottom Split: Compliance Proof + Architecture Diagram Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card accent="emerald" className="lg:col-span-5">
          <CardHeader
            title="Anti-Wash & Non-Circular DAG Audit"
            subtitle="Live deterministic audit over the default split plan, demo swap history, and 6 Ace paid briefings."
            badge={
              <Badge
                tone={
                  demoCompliance.status === "clean"
                    ? "emerald"
                    : demoCompliance.status === "warning"
                    ? "amber"
                    : "rose"
                }
                dot
              >
                {demoCompliance.status.toUpperCase()} · {demoCompliance.score}/100
              </Badge>
            }
          />
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-[#1E293B] bg-[#090F1B] p-2.5">
                <div className="font-mono text-base font-semibold text-emerald-400 tabular-nums">
                  {demoDagResult.cycles.length}
                </div>
                <div className="text-[10px] text-[#94A3B8]">Cycles Found</div>
              </div>
              <div className="rounded-lg border border-[#1E293B] bg-[#090F1B] p-2.5">
                <div className="font-mono text-base font-semibold text-cyan-300 tabular-nums">
                  {demoCompliance.checkedRoutes}
                </div>
                <div className="text-[10px] text-[#94A3B8]">DAG Routes</div>
              </div>
              <div className="rounded-lg border border-[#1E293B] bg-[#090F1B] p-2.5">
                <div className="font-mono text-base font-semibold text-violet-300 tabular-nums">
                  {demoCompliance.checkedAceReceipts}
                </div>
                <div className="text-[10px] text-[#94A3B8]">Ace Briefs</div>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-slate-300">
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">{demoCompliance.summary}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/router"
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Test Cycle Injection</span>
              </Link>
              <Link
                href="/intel"
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-500/20"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preview Ace Briefing</span>
              </Link>
            </div>
          </div>
        </Card>

        <Card accent="cyan" className="lg:col-span-7">
          <CardHeader
            title="16:9 Vector Architecture Blueprint"
            subtitle="High-resolution dark-mode vector diagram. Export as a 1600×900 PNG for X / Twitter uploads (X rejects raw .svg files)."
            action={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <DownloadDiagramPngButton
                  label="Download PNG (1600×900)"
                  variant="cyan"
                  size="xs"
                />
                <a
                  href="/diagrams/aegisflow-architecture.svg"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-500/40 hover:text-cyan-200"
                >
                  <span>Open SVG</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            }
          />
          <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#070B12]">
            {!diagramMissing ? (
              <Image
                src="/diagrams/aegisflow-architecture.svg"
                alt="AegisFlow 16:9 Architecture Diagram showing Steve Capital Commander, Yield, MultiHopper DAG Router, and Ace Data Cloud Intel pipeline"
                width={1600}
                height={900}
                unoptimized
                onError={() => setDiagramMissing(true)}
                className="h-auto w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center text-xs text-[#94A3B8]">
                <span className="font-mono text-slate-300">
                  /diagrams/aegisflow-architecture.svg
                </span>
                <span>
                  High-resolution vector blueprint serves directly from{" "}
                  <code>public/diagrams/aegisflow-architecture.svg</code>.
                </span>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
