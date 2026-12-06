"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Download,
  GitBranch,
  Info,
  Lock,
  RefreshCcw,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { MetricTile } from "@/components/ui/MetricTile";
import { downloadTextFile } from "@/components/shared/download";
import type { DagRouteEdge, DagVaultNode } from "@/lib/types";
import {
  CIRCULAR_DEMO_EDGE,
  DEFAULT_DAG_NODES,
  DEFAULT_MANDATE_POLICY,
} from "@/lib/presets";
import { buildDefaultSplitPlan, validateDagRoutes } from "@/lib/engine";
import {
  formatSol,
  formatUsdc,
  fromMicroUsdc,
  toMicroUsdc,
} from "@/lib/format";

interface PositionedNode {
  node: DagVaultNode;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

function layoutDagNodes(nodes: DagVaultNode[]): Map<string, PositionedNode> {
  const map = new Map<string, PositionedNode>();
  const commander = nodes.find(
    (n) => n.role === "commander" || n.id.includes("commander")
  );
  const sinks = nodes.filter((n) => n.isSink && n.id !== commander?.id);
  const others = nodes.filter(
    (n) => n.id !== commander?.id && !sinks.some((s) => s.id === n.id)
  );

  if (commander) {
    map.set(commander.id, {
      node: commander,
      cx: 155,
      cy: 195,
      width: 210,
      height: 76,
    });
  }

  others.forEach((n, idx) => {
    map.set(n.id, {
      node: n,
      cx: 155,
      cy: 64 + idx * 74,
      width: 196,
      height: 54,
    });
  });

  const sinkCount = Math.max(sinks.length, 1);
  const topY = 58;
  const bottomY = 332;
  const step = sinkCount > 1 ? (bottomY - topY) / (sinkCount - 1) : 0;

  sinks.forEach((sink, idx) => {
    map.set(sink.id, {
      node: sink,
      cx: 616,
      cy: sinkCount === 1 ? 195 : topY + idx * step,
      width: 256,
      height: 58,
    });
  });

  return map;
}

function nodeAccent(node: DagVaultNode, inCycle: boolean): string {
  if (inCycle) return "#F43F5E";
  switch (node.role) {
    case "commander":
      return "#10B981";
    case "yield_sink":
      return "#34D399";
    case "gas_sink":
      return "#F59E0B";
    case "savings_sink":
      return "#06B6D4";
    case "private_sink":
      return "#8B5CF6";
    default:
      return "#64748B";
  }
}

export function DagRouterCanvas() {
  const [distributableUsdc, setDistributableUsdc] = useState<number>(12);
  const [includeMagicBlock, setIncludeMagicBlock] = useState<boolean>(true);
  const [injectCircularLoop, setInjectCircularLoop] = useState<boolean>(false);
  const [trmEnabledAll, setTrmEnabledAll] = useState<boolean>(true);
  const [hopOverrides, setHopOverrides] = useState<Record<string, number>>({});
  const [dustFloorUsdc, setDustFloorUsdc] = useState<number>(
    fromMicroUsdc(DEFAULT_MANDATE_POLICY.minRouteTransferMicroUsdc)
  );

  const baseEdges = useMemo(() => {
    const raw = buildDefaultSplitPlan(
      toMicroUsdc(distributableUsdc),
      includeMagicBlock
    );
    return raw.map((edge) => ({
      ...edge,
      hops: hopOverrides[edge.id] ?? edge.hops,
      trmScreened: trmEnabledAll ? edge.trmScreened : false,
    }));
  }, [distributableUsdc, includeMagicBlock, hopOverrides, trmEnabledAll]);

  const activeNodes = useMemo(() => {
    if (includeMagicBlock) return DEFAULT_DAG_NODES;
    const usedIds = new Set<string>();
    baseEdges.forEach((e) => {
      usedIds.add(e.from);
      usedIds.add(e.to);
    });
    if (injectCircularLoop) {
      usedIds.add(CIRCULAR_DEMO_EDGE.from);
      usedIds.add(CIRCULAR_DEMO_EDGE.to);
    }
    return DEFAULT_DAG_NODES.filter(
      (n) => n.role !== "private_sink" || usedIds.has(n.id)
    );
  }, [baseEdges, includeMagicBlock, injectCircularLoop]);

  const proposedEdges: DagRouteEdge[] = useMemo(() => {
    if (!injectCircularLoop) return baseEdges;
    return [...baseEdges, CIRCULAR_DEMO_EDGE];
  }, [baseEdges, injectCircularLoop]);

  const validation = useMemo(
    () =>
      validateDagRoutes(
        activeNodes,
        proposedEdges,
        [],
        toMicroUsdc(dustFloorUsdc)
      ),
    [activeNodes, proposedEdges, dustFloorUsdc]
  );

  const nodePositions = useMemo(() => layoutDagNodes(activeNodes), [activeNodes]);

  const cycleNodeIds = useMemo(() => {
    const set = new Set<string>();
    validation.cycles.forEach((cycle) => cycle.forEach((id) => set.add(id)));
    return set;
  }, [validation.cycles]);

  const cycleEdgePairs = useMemo(() => {
    const pairs = new Set<string>();
    validation.cycles.forEach((cycle) => {
      for (let i = 0; i < cycle.length - 1; i++) {
        pairs.add(`${cycle[i]}->${cycle[i + 1]}`);
      }
    });
    return pairs;
  }, [validation.cycles]);

  const routeExportJson = useMemo(
    () =>
      JSON.stringify(
        {
          schema: "aegisflow.multihopper.dag.v1",
          enforcedAcyclic: true,
          valid: validation.valid,
          isAcyclic: validation.isAcyclic,
          uniquePrincipalMicroUsdc: validation.uniquePrincipalMicroUsdc,
          uniquePrincipalUsdc: formatUsdc(validation.uniquePrincipalMicroUsdc),
          naiveHopWeightedMicroUsdc: validation.naiveHopWeightedMicroUsdc,
          completedRouteCount: validation.completedRouteCount,
          topologicalOrder: validation.topologicalOrder,
          cyclesDetected: validation.cycles,
          routes: proposedEdges,
        },
        null,
        2
      ),
    [proposedEdges, validation]
  );

  const inflationRatio =
    validation.uniquePrincipalMicroUsdc > 0
      ? (
          validation.naiveHopWeightedMicroUsdc /
          validation.uniquePrincipalMicroUsdc
        ).toFixed(2)
      : "1.00";

  return (
    <div className="space-y-6">
      <ModeBanner
        mode="demo"
        compact
        message="MultiHopper strict DAG auditor runs 3-color DFS + Kahn's topological sort in real time to prevent circular transfers (A → B → A) and artificial hop-multiplied volume."
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F1F5F9] sm:text-2xl">
            MultiHopper Non-Circular DAG Studio
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            One-way Token-2022 wrapped treasury routing with TRM Labs screening,
            optional MagicBlock private reserve, and interactive cycle rejection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInjectCircularLoop((prev) => !prev)}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all ${
            injectCircularLoop
              ? "border-rose-400 bg-rose-500 text-white shadow-lg shadow-rose-500/25"
              : "border-rose-500/45 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20"
          }`}
        >
          {injectCircularLoop ? (
            <>
              <RefreshCcw className="h-4 w-4" aria-hidden="true" />
              <span>Remove Circular Loop</span>
            </>
          ) : (
            <>
              <AlertOctagon className="h-4 w-4" aria-hidden="true" />
              <span>Inject Circular Loop (Cold Savings → Commander)</span>
            </>
          )}
        </button>
      </div>

      {/* Live Cycle / Validation Banner */}
      {!validation.isAcyclic || !validation.valid ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/50 bg-rose-500/12 p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <div className="font-mono text-sm font-bold text-rose-200 uppercase">
                  {!validation.isAcyclic
                    ? "ROUTE REJECTED — CIRCULAR LOOP DETECTED"
                    : "ROUTE WARNING — VALIDATION ISSUES DETECTED"}
                </div>
                <p className="mt-1 text-xs text-rose-100/90">
                  OOBE &amp; MultiHopper explicitly disqualify circular transfers
                  (A → B → A) and artificial routing volume. AegisRouter blocks
                  signing until the graph is strictly acyclic and passes dust/TRM
                  rules.
                </p>
                {validation.cycles.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-rose-200">
                      DFS Cycle Path:
                    </span>
                    {validation.cycles.map((cycle, idx) => (
                      <code
                        key={idx}
                        className="rounded-lg border border-rose-400/40 bg-[#070B12] px-2.5 py-1 font-mono text-[11px] text-rose-300"
                      >
                        {cycle.join(" → ")}
                      </code>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
            <Badge tone="rose" dot>
              BLOCKED ({validation.issues.length} issue
              {validation.issues.length === 1 ? "" : "s"})
            </Badge>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/8 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-emerald-100">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>Strict DAG Verified:</strong> 0 cycles, 0 self-transfers, 0
              historical reversals. All {validation.completedRouteCount} outbound
              routes terminate in dedicated sink vaults.
            </span>
          </div>
          <Badge tone="emerald" dot>
            ACYCLIC PASS
          </Badge>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile
          label="Unique Principal Volume"
          value={formatUsdc(validation.uniquePrincipalMicroUsdc)}
          sublabel="Counted ONCE per route"
          tone="cyan"
          icon={<GitBranch className="h-4 w-4" />}
        />
        <MetricTile
          label="Naive Hop-Weighted (Rejected)"
          value={formatUsdc(validation.naiveHopWeightedMicroUsdc)}
          sublabel={`${inflationRatio}× inflation ignored`}
          tone="amber"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <MetricTile
          label="Completed Routes"
          value={String(validation.completedRouteCount)}
          sublabel={`${validation.totalIntermediateHops} total intermediate hops`}
          tone="emerald"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <MetricTile
          label="Est. Solana Fees"
          value={formatSol(validation.estimatedTotalFeeLamports, 5)}
          sublabel="Base + priority + Token-2022"
          tone="default"
          icon={<Lock className="h-4 w-4" />}
        />
      </div>

      {/* Interactive SVG DAG + Controls */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card
          accent={validation.isAcyclic ? "cyan" : "rose"}
          className="xl:col-span-8"
        >
          <CardHeader
            title="Live Directed Acyclic Graph Topology"
            subtitle="Animated dashes show strict one-way fund flow. Toggle the circular loop button above to watch DFS detection highlight the offending cycle."
            badge={
              <Badge tone={validation.isAcyclic ? "cyan" : "rose"}>
                {validation.isAcyclic ? "DAG Valid" : "Cycle Alert"}
              </Badge>
            }
          />

          <div className="overflow-x-auto rounded-xl border border-[#1E293B] bg-[#070C16] p-2 sm:p-3">
            <svg
              viewBox="0 0 780 400"
              className="h-auto w-full min-w-[300px] select-none"
              role="img"
              aria-label="MultiHopper non-circular DAG topology diagram"
            >
              <defs>
                <marker
                  id="dag-arrow-cyan"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#06B6D4" />
                </marker>
                <marker
                  id="dag-arrow-violet"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#8B5CF6" />
                </marker>
                <marker
                  id="dag-arrow-rose"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#F43F5E" />
                </marker>
              </defs>

              <rect x="0" y="0" width="780" height="400" rx="10" fill="#070C16" />

              {/* Column headers */}
              <text
                x="155"
                y="24"
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontFamily="monospace"
                letterSpacing="1.4"
              >
                SOURCE AUTHORITY
              </text>
              <text
                x="374"
                y="24"
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontFamily="monospace"
                letterSpacing="1.4"
              >
                MULTIHOPPER / PRIVACY HOPS
              </text>
              <text
                x="616"
                y="24"
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontFamily="monospace"
                letterSpacing="1.4"
              >
                TERMINAL SINK VAULTS
              </text>

              {/* Edges */}
              {proposedEdges.map((edge) => {
                const fromPos = nodePositions.get(edge.from);
                const toPos = nodePositions.get(edge.to);
                if (!fromPos || !toPos) return null;

                const isReturnEdge =
                  edge.id === CIRCULAR_DEMO_EDGE.id || fromPos.cx > toPos.cx;
                const isCycleEdge =
                  isReturnEdge ||
                  cycleEdgePairs.has(`${edge.from}->${edge.to}`);
                const isPrivate = edge.channel === "magicblock_private";

                const stroke = isCycleEdge
                  ? "#F43F5E"
                  : isPrivate
                  ? "#8B5CF6"
                  : "#06B6D4";
                const marker = isCycleEdge
                  ? "url(#dag-arrow-rose)"
                  : isPrivate
                  ? "url(#dag-arrow-violet)"
                  : "url(#dag-arrow-cyan)";

                if (isReturnEdge) {
                  // Draw dramatic curved invalid return loop along bottom
                  const sx = fromPos.cx - fromPos.width / 2;
                  const sy = fromPos.cy + 14;
                  const tx = fromPos.cx > toPos.cx ? toPos.cx : toPos.cx;
                  const ty = toPos.cy + toPos.height / 2 + 4;
                  const pathD = `M ${sx} ${sy} C ${sx - 120} ${
                    sy + 125
                  }, ${tx + 40} ${ty + 145}, ${tx} ${ty}`;
                  const labelX = (sx + tx) / 2 - 20;
                  const labelY = Math.min(368, Math.max(sy, ty) + 92);

                  return (
                    <g key={edge.id}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#F43F5E"
                        strokeOpacity="0.25"
                        strokeWidth="7"
                      />
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth="2.4"
                        strokeDasharray="7 5"
                        className="animate-dag-flow"
                        markerEnd={marker}
                      />
                      <rect
                        x={labelX - 96}
                        y={labelY - 12}
                        width="192"
                        height="22"
                        rx="11"
                        fill="#2A0B14"
                        stroke="#F43F5E"
                        strokeWidth="1.2"
                      />
                      <text
                        x={labelX}
                        y={labelY + 3}
                        textAnchor="middle"
                        fill="#FDA4AF"
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        CYCLE BLOCKED · {formatUsdc(edge.amountMicroUsdc)}
                      </text>
                    </g>
                  );
                }

                const startX = fromPos.cx + fromPos.width / 2;
                const startY = fromPos.cy;
                const endX = toPos.cx - toPos.width / 2 - 4;
                const endY = toPos.cy;
                const ctrl1X = startX + 85;
                const ctrl2X = endX - 85;
                const pathD = `M ${startX} ${startY} C ${ctrl1X} ${startY}, ${ctrl2X} ${endY}, ${endX} ${endY}`;
                const midX = (startX + endX) / 2;
                const midY = (startY + endY) / 2;

                return (
                  <g key={edge.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity={isCycleEdge ? 0.95 : 0.78}
                      strokeWidth={isCycleEdge ? 2.6 : 1.9}
                      strokeDasharray="6 4"
                      className="animate-dag-flow"
                      markerEnd={marker}
                    />
                    {/* Hop + Amount Pill */}
                    <rect
                      x={midX - 68}
                      y={midY - 11}
                      width="136"
                      height="22"
                      rx="11"
                      fill={isCycleEdge ? "#2A0B14" : "#0B1323"}
                      stroke={stroke}
                      strokeWidth="1"
                    />
                    <text
                      x={midX}
                      y={midY + 3.5}
                      textAnchor="middle"
                      fill={
                        isCycleEdge
                          ? "#FDA4AF"
                          : isPrivate
                          ? "#DDD6FE"
                          : "#A5F3FC"
                      }
                      fontSize="9.5"
                      fontFamily="monospace"
                      fontWeight="600"
                    >
                      {formatUsdc(edge.amountMicroUsdc)} · {edge.hops}h
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {Array.from(nodePositions.values()).map(
                ({ node, cx, cy, width, height }) => {
                  const inCycle = cycleNodeIds.has(node.id);
                  const stroke = nodeAccent(node, inCycle);
                  const x = cx - width / 2;
                  const y = cy - height / 2;

                  return (
                    <g key={node.id}>
                      <rect
                        x={x}
                        y={y}
                        width={width}
                        height={height}
                        rx="12"
                        fill={
                          inCycle
                            ? "rgba(244, 63, 94, 0.16)"
                            : node.role === "commander"
                            ? "rgba(16, 185, 129, 0.12)"
                            : "#0E1525"
                        }
                        stroke={stroke}
                        strokeWidth={inCycle || node.role === "commander" ? 2 : 1.3}
                      />
                      <circle cx={x + 16} cy={y + 22} r="4" fill={stroke} />
                      <text
                        x={x + 28}
                        y={y + 26}
                        fill="#F1F5F9"
                        fontSize="11.5"
                        fontWeight="700"
                      >
                        {node.label}
                      </text>
                      <text
                        x={x + 16}
                        y={y + 44}
                        fill={inCycle ? "#FDA4AF" : "#94A3B8"}
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        {node.isSink ? "TERMINAL SINK (out=0)" : "SOURCE VAULT"}
                      </text>
                      {node.role === "commander" ? (
                        <text
                          x={x + 16}
                          y={y + 61}
                          fill="#6EE7B7"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          Pool: {formatUsdc(toMicroUsdc(distributableUsdc))}
                        </text>
                      ) : null}
                    </g>
                  );
                }
              )}
            </svg>
          </div>

          {/* Topological Execution Order */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-medium text-[#94A3B8]">
              Kahn Topological Order:
            </span>
            {validation.isAcyclic && validation.topologicalOrder.length > 0 ? (
              validation.topologicalOrder.map((id, idx) => (
                <span key={id} className="inline-flex items-center gap-1.5">
                  <code className="rounded-md border border-[#1E293B] bg-[#090F1B] px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                    {id}
                  </code>
                  {idx < validation.topologicalOrder.length - 1 ? (
                    <span className="text-slate-600">→</span>
                  ) : null}
                </span>
              ))
            ) : (
              <span className="font-mono text-[11px] text-rose-300">
                NONE — topological ordering impossible while cycle exists
              </span>
            )}
          </div>
        </Card>

        {/* Right Controls & Unique Principal Explainer */}
        <div className="space-y-5 xl:col-span-4">
          <Card>
            <CardHeader
              title="Split Parameters"
              subtitle="Adjust distributable tranche & privacy channels."
            />
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <label htmlFor="dist-slider" className="text-slate-300">
                    Distributable Split Pool
                  </label>
                  <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                    {formatUsdc(toMicroUsdc(distributableUsdc))}
                  </span>
                </div>
                <input
                  id="dist-slider"
                  type="range"
                  min={1}
                  max={100}
                  step={0.5}
                  value={distributableUsdc}
                  onChange={(e) => setDistributableUsdc(Number(e.target.value))}
                  className="aegis-slider w-full"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-[#64748B]">
                  <span>1 USDC (tests dust floor)</span>
                  <span>100 USDC</span>
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="dag-dust" className="text-slate-300">
                    Dust Floor Guard (USDC)
                  </label>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {dustFloorUsdc.toFixed(2)} USDC
                  </span>
                </div>
                <input
                  id="dag-dust"
                  type="range"
                  min={0.1}
                  max={3}
                  step={0.1}
                  value={dustFloorUsdc}
                  onChange={(e) => setDustFloorUsdc(Number(e.target.value))}
                  className="aegis-slider w-full"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#1E293B] bg-[#090F1B] p-3 text-xs">
                <div>
                  <div className="font-medium text-[#F1F5F9]">
                    MagicBlock Private Reserve
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Include confidential SPL transfer sink
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={includeMagicBlock}
                  onChange={(e) => setIncludeMagicBlock(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#1E293B] bg-[#090F1B] p-3 text-xs">
                <div>
                  <div className="font-medium text-[#F1F5F9]">
                    TRM Labs Screening Active
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Uncheck to inspect screening warnings
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={trmEnabledAll}
                  onChange={(e) => setTrmEnabledAll(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>
            </div>
          </Card>

          {/* Unique-Principal-Counted-Once Explainer */}
          <Card accent="amber">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="min-w-0 text-xs">
                <h3 className="font-semibold text-[#F1F5F9]">
                  Unique Principal Counted Once
                </h3>
                <p className="mt-1 leading-relaxed text-[#94A3B8]">
                  A <strong>3-hop</strong> MultiHopper transfer of{" "}
                  <span className="font-mono text-slate-200">2.00 USDC</span>{" "}
                  reports <strong className="text-emerald-300">2.00 USDC</strong>{" "}
                  unique volume —{" "}
                  <span className="text-rose-300 line-through">NOT 6.00 USDC</span>
                  ! Intermediate Token-2022 wrapper hops are logged for telemetry
                  only and never double-counted.
                </p>
                <div className="mt-3 space-y-1.5 rounded-lg border border-[#1E293B] bg-[#090F1B] p-2.5 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Reported Volume:</span>
                    <span className="font-semibold text-emerald-300 tabular-nums">
                      {formatUsdc(validation.uniquePrincipalMicroUsdc)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Hop-Multiplied:</span>
                    <span className="text-rose-300 line-through tabular-nums">
                      {formatUsdc(validation.naiveHopWeightedMicroUsdc)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#1E293B] pt-1.5 text-[10px]">
                    <span className="text-[#64748B]">Base + Priority Fee:</span>
                    <span className="text-slate-300 tabular-nums">
                      {formatSol(
                        validation.estimatedBaseFeeLamports +
                          validation.estimatedPriorityFeeLamports,
                        5
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[#64748B]">Token-2022 Overhead:</span>
                    <span className="text-slate-300 tabular-nums">
                      {formatSol(validation.estimatedToken2022OverheadLamports, 5)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Route Table + Validation Issues */}
      <Card>
        <CardHeader
          title="Proposed Route Ledger"
          subtitle="Adjust intermediate hop count per edge to verify unique principal stays invariant while naive hop-weighted volume changes."
          action={
            <div className="flex items-center gap-2">
              <CopyButton
                text={routeExportJson}
                label="Copy Route JSON"
                variant="cyan"
                size="xs"
              />
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "aegisflow-multihopper-dag.json",
                    routeExportJson,
                    "application/json"
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-slate-600"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>Download JSON</span>
              </button>
            </div>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#1E293B] text-[10px] tracking-wider text-[#64748B] uppercase">
                <th className="py-2.5 pr-3">Route Edge</th>
                <th className="px-3 py-2.5">Channel</th>
                <th className="px-3 py-2.5 text-right">Principal</th>
                <th className="px-3 py-2.5 text-center">Hops</th>
                <th className="px-3 py-2.5 text-center">TRM Labs</th>
                <th className="py-2.5 pl-3">Purpose / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]/70">
              {proposedEdges.map((edge) => {
                const isInjected = edge.id === CIRCULAR_DEMO_EDGE.id;
                const isDust = validation.dustEdgeIds.includes(edge.id);
                const isUnscreened = validation.unscreenedEdgeIds.includes(
                  edge.id
                );
                return (
                  <tr
                    key={edge.id}
                    className={
                      isInjected ? "bg-rose-500/10" : "hover:bg-slate-800/30"
                    }
                  >
                    <td className="py-3 pr-3 font-mono text-[11px] text-slate-200">
                      <span className={isInjected ? "text-rose-300" : ""}>
                        {edge.from} → {edge.to}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        tone={
                          isInjected
                            ? "rose"
                            : edge.channel === "magicblock_private"
                            ? "violet"
                            : "cyan"
                        }
                      >
                        {edge.channel === "magicblock_private"
                          ? "MagicBlock"
                          : "MultiHopper"}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-slate-100 tabular-nums">
                      {formatUsdc(edge.amountMicroUsdc)}
                      {isDust ? (
                        <span className="ml-1.5 text-[10px] text-amber-300">
                          (dust)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {isInjected ? (
                        <span className="font-mono text-rose-300">
                          {edge.hops}
                        </span>
                      ) : (
                        <select
                          aria-label={`Intermediate hops for ${edge.id}`}
                          value={edge.hops}
                          onChange={(e) =>
                            setHopOverrides((prev) => ({
                              ...prev,
                              [edge.id]: Number(e.target.value),
                            }))
                          }
                          className="rounded border border-[#1E293B] bg-[#090F1B] px-1.5 py-0.5 font-mono text-[11px] text-slate-200"
                        >
                          {[1, 2, 3, 4, 5].map((h) => (
                            <option key={h} value={h}>
                              {h} hop{h === 1 ? "" : "s"}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {edge.trmScreened && !isUnscreened ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                          <ShieldOff className="h-3.5 w-3.5" />
                          Unscreened
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-slate-300">
                      {isInjected ? (
                        <span className="font-medium text-rose-300">
                          REJECTED — Invalid return cycle ({edge.purpose})
                        </span>
                      ) : (
                        edge.purpose
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {validation.issues.length > 0 ? (
          <div className="mt-4 space-y-2 border-t border-[#1E293B] pt-4">
            <div className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Validation Diagnostics ({validation.issues.length})
            </div>
            {validation.issues.map((issue, idx) => (
              <div
                key={`${issue.code}-${idx}`}
                className={`flex flex-wrap items-start gap-2 rounded-lg border p-2.5 text-xs ${
                  issue.severity === "block"
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-100"
                }`}
              >
                <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                  {issue.code}
                </code>
                <span className="flex-1">{issue.message}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
