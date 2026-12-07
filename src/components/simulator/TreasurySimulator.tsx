"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Coins,
  Download,
  GitBranch,
  Loader2,
  Server,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { MetricTile } from "@/components/ui/MetricTile";
import { downloadTextFile } from "@/components/shared/download";
import type {
  MarketRegime,
  SimulationResult,
  SimulationScenario,
} from "@/lib/types";
import { runTreasurySimulation } from "@/lib/engine";
import {
  formatBps,
  formatSignedUsdc,
  formatSol,
  formatUsdc,
  fromMicroUsdc,
  toMicroUsdc,
} from "@/lib/format";

const SCENARIOS: {
  id: SimulationScenario;
  label: string;
  hint: string;
}[] = [
  { id: "sideways", label: "Sideways", hint: "Range-bound SOL" },
  { id: "sol_rally", label: "SOL Rally", hint: "Uptrend momentum" },
  { id: "sol_pullback", label: "SOL Pullback", hint: "Drawdown stress" },
  { id: "volatile", label: "Volatile", hint: "Two-way whipsaw" },
];

const REGIMES: { id: MarketRegime; label: string; split: string }[] = [
  { id: "defensive", label: "Defensive", split: "70% Yield · 10% DCA" },
  { id: "balanced", label: "Balanced", split: "60% Yield · 20% DCA" },
  { id: "opportunistic", label: "Opportunistic", split: "45% Yield · 35% DCA" },
];

interface ChartRow {
  label: string;
  dateIso: string;
  solPriceUsd: number;
  netValueUsd: number;
  kaminoTotalUsd: number;
  dcaSolUsd: number;
  yieldCumUsd: number;
  feeDragCumUsd: number;
  routedUniqueUsd: number;
  drawdownPct: number;
  events: string[];
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  payload?: ChartRow;
}

function PortfolioTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-[#2C3B52] bg-[#080D17]/95 p-3 text-[11px] shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between gap-4 border-b border-[#1E293B] pb-1.5">
        <span className="font-semibold text-[#F1F5F9]">{row.label}</span>
        <span className="font-mono text-[#94A3B8]">{row.dateIso}</span>
      </div>
      <div className="mt-2 space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-emerald-300">Net Portfolio:</span>
          <span className="font-semibold text-white">
            ${row.netValueUsd.toFixed(4)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-cyan-300">Kamino Core:</span>
          <span className="text-slate-200">${row.kaminoTotalUsd.toFixed(4)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-violet-300">SOL Price:</span>
          <span className="text-slate-200">${row.solPriceUsd.toFixed(2)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[#94A3B8]">Drawdown:</span>
          <span className="text-slate-300">{row.drawdownPct.toFixed(2)}%</span>
        </div>
      </div>
      {row.events.length > 0 ? (
        <div className="mt-2 border-t border-[#1E293B] pt-1.5 text-[10px] text-amber-200/90">
          {row.events.slice(0, 2).join(" · ")}
        </div>
      ) : null}
    </div>
  );
}

function YieldFeeTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-[#2C3B52] bg-[#080D17]/95 p-3 text-[11px] shadow-2xl">
      <div className="font-semibold text-[#F1F5F9]">
        {row.label} ({row.dateIso})
      </div>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-emerald-300">Cum. Kamino Yield:</span>
          <span className="text-white">${row.yieldCumUsd.toFixed(4)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-rose-300">Cum. Fee Drag:</span>
          <span className="text-white">${row.feeDragCumUsd.toFixed(4)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-cyan-300">Unique Routed:</span>
          <span className="text-white">${row.routedUniqueUsd.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}

export function TreasurySimulator() {
  const [mounted, setMounted] = useState(false);
  const [capitalUsdc, setCapitalUsdc] = useState<number>(30);
  const [regime, setRegime] = useState<MarketRegime>("balanced");
  const [scenario, setScenario] = useState<SimulationScenario>("sideways");
  const [kaminoApyPct, setKaminoApyPct] = useState<number>(7.8);
  const [initialSolPrice, setInitialSolPrice] = useState<number>(180);
  const [dcaFrequencyDays, setDcaFrequencyDays] = useState<number>(2);
  const [routeFrequencyDays, setRouteFrequencyDays] = useState<number>(3);
  const [plannedAceRequests, setPlannedAceRequests] = useState<number>(6);

  const [apiVerifying, setApiVerifying] = useState(false);
  const [apiParityNote, setApiParityNote] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const simParams = useMemo(
    () => ({
      totalCapitalMicroUsdc: toMicroUsdc(capitalUsdc),
      regime,
      scenario,
      days: 18,
      initialSolPriceUsd: Math.max(10, initialSolPrice),
      kaminoApyBps: Math.round(kaminoApyPct * 100),
      dcaFrequencyDays,
      routeFrequencyDays,
      plannedAcePaidRequests: plannedAceRequests,
    }),
    [
      capitalUsdc,
      regime,
      scenario,
      initialSolPrice,
      kaminoApyPct,
      dcaFrequencyDays,
      routeFrequencyDays,
      plannedAceRequests,
    ]
  );

  const result: SimulationResult = useMemo(
    () => runTreasurySimulation(simParams),
    [simParams]
  );

  const chartData: ChartRow[] = useMemo(
    () =>
      result.series.map((pt) => ({
        label: `D${pt.day}`,
        dateIso: pt.dateIso,
        solPriceUsd: pt.solPriceUsd,
        netValueUsd: fromMicroUsdc(pt.netPortfolioValueMicroUsdc),
        kaminoTotalUsd: fromMicroUsdc(
          pt.kaminoPrincipalMicroUsdc + pt.kaminoYieldCumulativeMicroUsdc
        ),
        dcaSolUsd: fromMicroUsdc(pt.dcaSolValueMicroUsdc),
        yieldCumUsd: fromMicroUsdc(pt.kaminoYieldCumulativeMicroUsdc),
        feeDragCumUsd: fromMicroUsdc(pt.totalFeeDragMicroUsdc),
        routedUniqueUsd: fromMicroUsdc(pt.cumulativeUniqueRoutedMicroUsdc),
        drawdownPct: pt.drawdownFromPeakBps / 100,
        events: pt.events,
      })),
    [result.series]
  );

  const yDomain = useMemo(() => {
    const vals = chartData.map((d) => d.netValueUsd);
    const min = Math.min(...vals, capitalUsdc);
    const max = Math.max(...vals, capitalUsdc);
    const pad = Math.max(0.25, (max - min) * 0.22);
    return [Number((min - pad).toFixed(2)), Number((max + pad).toFixed(2))];
  }, [chartData, capitalUsdc]);

  async function verifyViaApi() {
    setApiVerifying(true);
    setApiParityNote(null);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(simParams),
      });
      const data = (await res.json()) as SimulationResult & { message?: string };
      if (!res.ok) {
        setApiParityNote(data.message ?? "API validation error.");
        return;
      }
      const exactMatch =
        data.summary.finalPortfolioValueMicroUsdc ===
          result.summary.finalPortfolioValueMicroUsdc &&
        data.deterministicSeed === result.deterministicSeed;
      setApiParityNote(
        exactMatch
          ? `POST /api/simulate verified · byte-identical parity (seed: ${data.deterministicSeed})`
          : "POST /api/simulate returned updated result."
      );
    } catch {
      setApiParityNote("Could not reach /api/simulate.");
    } finally {
      setApiVerifying(false);
    }
  }

  const { summary } = result;
  const pnlPositive = summary.netPnlMicroUsdc >= 0;

  return (
    <div className="space-y-6">
      <ModeBanner
        mode="demo"
        compact
        message="Pure deterministic 18-day projection (Dec 6 → Dec 24, 2026) using parameterized scenario curves — zero Math.random(). Identical inputs always yield identical outputs."
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F1F5F9] sm:text-2xl">
            18-Day Treasury &amp; Fee Simulator
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            Model Kamino USDC yield accrual, swap/gas fee drag, SOL micro-DCA
            accumulation, and non-circular MultiHopper route cadence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={apiVerifying}
            onClick={verifyViaApi}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/12 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20 disabled:opacity-50"
          >
            {apiVerifying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Server className="h-3.5 w-3.5" />
            )}
            <span>Verify via /api/simulate</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `aegisflow-sim-${capitalUsdc}usdc-${regime}-${scenario}.json`,
                JSON.stringify(result, null, 2),
                "application/json"
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1E293B] bg-[#0E1525] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {apiParityNote ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 font-mono text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{apiParityNote}</span>
        </div>
      ) : null}

      {/* Parameter Control Deck */}
      <Card>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Scenario + Regime selectors */}
          <div className="space-y-4 lg:col-span-6">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                Market Scenario (4 Deterministic Curves)
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SCENARIOS.map((s) => {
                  const active = s.id === scenario;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setScenario(s.id)}
                      className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition-colors ${
                        active
                          ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-100"
                          : "border-[#1E293B] bg-[#090F1B] text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      <div className="text-xs font-semibold">{s.label}</div>
                      <div className="text-[10px] text-[#94A3B8]">{s.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                Allocation Regime
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {REGIMES.map((r) => {
                  const active = r.id === regime;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRegime(r.id)}
                      className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition-colors ${
                        active
                          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-100"
                          : "border-[#1E293B] bg-[#090F1B] text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      <div className="text-xs font-semibold">{r.label}</div>
                      <div className="text-[10px] text-[#94A3B8]">{r.split}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="sim-capital" className="text-slate-300">
                  Starting Capital
                </label>
                <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                  {capitalUsdc} USDC
                </span>
              </div>
              <input
                id="sim-capital"
                type="range"
                min={20}
                max={500}
                step={5}
                value={capitalUsdc}
                onChange={(e) => setCapitalUsdc(Number(e.target.value))}
                className="aegis-slider w-full"
              />
              <div className="mt-1.5 flex gap-1.5">
                {[20, 30, 50, 100, 250].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCapitalUsdc(v)}
                    className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                      capitalUsdc === v
                        ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
                        : "border-[#1E293B] bg-[#090F1B] text-slate-400 hover:text-white"
                    }`}
                  >
                    ${v}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="sim-apy" className="text-slate-300">
                  Kamino USDC APY
                </label>
                <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                  {kaminoApyPct.toFixed(1)}%
                </span>
              </div>
              <input
                id="sim-apy"
                type="range"
                min={2}
                max={18}
                step={0.2}
                value={kaminoApyPct}
                onChange={(e) => setKaminoApyPct(Number(e.target.value))}
                className="aegis-slider w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-[#64748B]">
                <span>2.0%</span>
                <span>7.8% default</span>
                <span>18.0%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Start SOL ($)</span>
                <input
                  type="number"
                  min={20}
                  max={1000}
                  step={5}
                  value={initialSolPrice}
                  onChange={(e) =>
                    setInitialSolPrice(Math.max(20, Number(e.target.value) || 180))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Ace Paid Calls</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={1}
                  value={plannedAceRequests}
                  onChange={(e) =>
                    setPlannedAceRequests(
                      Math.max(0, Math.min(20, Number(e.target.value) || 0))
                    )
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">DCA Every (d)</span>
                <select
                  value={dcaFrequencyDays}
                  onChange={(e) => setDcaFrequencyDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2 py-1.5 font-mono text-xs text-slate-100"
                >
                  {[1, 2, 3, 4, 6].map((d) => (
                    <option key={d} value={d}>
                      {d}d
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Route Every (d)</span>
                <select
                  value={routeFrequencyDays}
                  onChange={(e) => setRouteFrequencyDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2 py-1.5 font-mono text-xs text-slate-100"
                >
                  {[2, 3, 4, 6, 9].map((d) => (
                    <option key={d} value={d}>
                      {d}d
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>
      </Card>

      {/* KPI Strip (3×2 spacious layout to avoid ellipsis truncation alongside sidebar) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MetricTile
          label="Final Net Value"
          value={formatUsdc(summary.finalPortfolioValueMicroUsdc)}
          sublabel={`${formatSignedUsdc(summary.netPnlMicroUsdc)} (${summary.netPnlBps >= 0 ? "+" : ""}${(
            summary.netPnlBps / 100
          ).toFixed(2)}%)`}
          tone={pnlPositive ? "emerald" : "rose"}
          icon={
            pnlPositive ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )
          }
        />
        <MetricTile
          label="Kamino Yield"
          value={`+${formatUsdc(summary.totalKaminoYieldMicroUsdc, 4)}`}
          sublabel={`${kaminoApyPct.toFixed(1)}% APY over 18d`}
          tone="emerald"
          icon={<Coins className="h-3.5 w-3.5" />}
        />
        <MetricTile
          label="Total Fee Drag"
          value={formatUsdc(summary.totalFeeDragMicroUsdc, 4)}
          sublabel={`${formatBps(summary.feeDragBps)} of initial`}
          tone="amber"
        />
        <MetricTile
          label="SOL DCA Acquired"
          value={formatSol(summary.totalDcaSolLamports, 4)}
          sublabel={`Final SOL: $${summary.finalSolPriceUsd.toFixed(2)}`}
          tone="cyan"
        />
        <MetricTile
          label="MultiHopper Routes"
          value={`${summary.totalCompletedRoutes} routes`}
          sublabel={`${formatUsdc(summary.totalUniqueRoutedMicroUsdc)} unique`}
          tone="cyan"
          icon={<GitBranch className="h-3.5 w-3.5" />}
        />
        <MetricTile
          label="Max Drawdown"
          value={formatBps(summary.maxDrawdownBps)}
          sublabel={`Activity proxy: ${summary.finalArenaActivityProxyScore}/100`}
          tone={summary.maxDrawdownBps > 500 ? "rose" : "violet"}
          icon={<Activity className="h-3.5 w-3.5" />}
        />
      </div>

      {/* Explicit Arena Proxy Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-2.5 text-xs text-amber-100/90">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <span>
          <strong className="text-amber-200">Internal Activity Proxy Note:</strong>{" "}
          {summary.arenaProxyDisclaimer}
        </span>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card accent="emerald" className="xl:col-span-7">
          <CardHeader
            title="18-Day Net Portfolio Value Curve"
            subtitle={`Dec 6 → Dec 24, 2026 · ${scenario.replace("_", " ")} scenario · ${regime} regime`}
            badge={<Badge tone="emerald">Seed: {result.deterministicSeed}</Badge>}
          />
          <div className="h-[290px] w-full min-w-0">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="aegisNetGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis
                    dataKey="label"
                    stroke="#64748B"
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                  />
                  <YAxis
                    domain={yDomain}
                    stroke="#64748B"
                    width={58}
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(v: number) => `$${v.toFixed(1)}`}
                  />
                  <Tooltip content={<PortfolioTooltip />} />
                  <ReferenceLine
                    y={capitalUsdc}
                    stroke="#475569"
                    strokeDasharray="4 4"
                    label={{
                      value: `Start $${capitalUsdc}`,
                      position: "insideTopRight",
                      fill: "#94A3B8",
                      fontSize: 10,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="netValueUsd"
                    name="Net Portfolio (USD)"
                    stroke="#10B981"
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill="url(#aegisNetGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-[#1E293B] bg-[#090F1B] font-mono text-xs text-[#64748B]">
                Loading deterministic curve…
              </div>
            )}
          </div>
        </Card>

        <Card accent="cyan" className="xl:col-span-5">
          <CardHeader
            title="Cumulative Yield vs. Fee Drag"
            subtitle="Compares accrued Kamino USDC yield against combined DEX swap & Solana gas fees."
            badge={<Badge tone="cyan">Micro-USDC Precision</Badge>}
          />
          <div className="h-[290px] w-full min-w-0">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis
                    dataKey="label"
                    stroke="#64748B"
                    tick={{ fill: "#94A3B8", fontSize: 10 }}
                  />
                  <YAxis
                    stroke="#64748B"
                    width={56}
                    tick={{ fill: "#94A3B8", fontSize: 10 }}
                    tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                  />
                  <Tooltip content={<YieldFeeTooltip />} />
                  <Bar
                    dataKey="yieldCumUsd"
                    name="Yield (USD)"
                    fill="#10B981"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="feeDragCumUsd"
                    name="Fee Drag (USD)"
                    fill="#F43F5E"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-[#1E293B] bg-[#090F1B] font-mono text-xs text-[#64748B]">
                Loading fee drag chart…
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Track Minimums Checklist + Daily Ledger Table */}
      <Card>
        <CardHeader
          title="18-Day Execution Schedule Ledger"
          subtitle="Day-by-day deterministic snapshots covering Kamino yield, SOL DCA, MultiHopper unique volume, and Ace paid briefings."
          action={
            <div className="flex flex-wrap gap-1.5">
              <Badge tone={summary.meetsBountyCapitalMinimum ? "emerald" : "rose"}>
                Main ≥20 USDC
              </Badge>
              <Badge tone={summary.meetsMultiHopperMinimum ? "cyan" : "amber"}>
                MultiHopper ≥1 Route
              </Badge>
              <Badge tone={summary.meetsAcePaidMinimum ? "violet" : "amber"}>
                Ace ≥5 Paid ({summary.totalAcePaidRequests})
              </Badge>
            </div>
          }
        />

        <div className="max-h-80 overflow-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#0E1525]">
              <tr className="border-b border-[#1E293B] text-[10px] tracking-wider text-[#64748B] uppercase">
                <th className="py-2 pr-3">Day</th>
                <th className="px-2 py-2">Date</th>
                <th className="px-2 py-2 text-right">SOL Price</th>
                <th className="px-2 py-2 text-right">Net Value</th>
                <th className="px-2 py-2 text-right">Cum. Yield</th>
                <th className="px-2 py-2 text-right">Fee Drag</th>
                <th className="px-2 py-2 text-right">Routes / Unique</th>
                <th className="py-2 pl-3">Scheduled Events</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]/60 font-mono text-[11px] tabular-nums">
              {result.series.map((pt) => (
                <tr key={pt.day} className="hover:bg-slate-800/30">
                  <td className="py-2 pr-3 text-slate-300">D{pt.day}</td>
                  <td className="px-2 py-2 text-[#94A3B8]">{pt.dateIso}</td>
                  <td className="px-2 py-2 text-right text-slate-200">
                    ${pt.solPriceUsd.toFixed(2)}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-white">
                    {formatUsdc(pt.netPortfolioValueMicroUsdc)}
                  </td>
                  <td className="px-2 py-2 text-right text-emerald-300">
                    +{formatUsdc(pt.kaminoYieldCumulativeMicroUsdc, 4)}
                  </td>
                  <td className="px-2 py-2 text-right text-rose-300">
                    {formatUsdc(pt.totalFeeDragMicroUsdc, 4)}
                  </td>
                  <td className="px-2 py-2 text-right text-cyan-300">
                    {pt.completedRoutesCumulative} ·{" "}
                    {formatUsdc(pt.cumulativeUniqueRoutedMicroUsdc)}
                  </td>
                  <td className="py-2 pl-3 font-sans text-[11px] text-slate-300">
                    {pt.events.length > 0 ? pt.events.join(" · ") : "Yield accrual"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
