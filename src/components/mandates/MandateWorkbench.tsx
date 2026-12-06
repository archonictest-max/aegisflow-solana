"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  OctagonAlert,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Zap,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { AllocationBar } from "@/components/overview/AllocationBar";
import { downloadTextFile } from "@/components/shared/download";
import {
  CHALLENGE_START_ISO,
  LAMPORTS_PER_SOL,
  type ActionHistoryState,
  type ActionKind,
  type MandatePolicy,
  type MarketRegime,
  type ProposedActionInput,
  type ProtocolId,
} from "@/lib/types";
import { CAPITAL_PRESETS, DEFAULT_MANDATE_POLICY } from "@/lib/presets";
import {
  computeAllocationPlan,
  deriveRegimeFromSentiment,
  evaluateAction,
  exportSteveCapitalMandateJson,
} from "@/lib/engine";
import {
  formatBps,
  formatSol,
  formatUsdc,
  fromMicroUsdc,
  toMicroUsdc,
} from "@/lib/format";

const ALL_PROTOCOLS: { id: ProtocolId; label: string; group: string }[] = [
  { id: "kamino", label: "Kamino", group: "Yield" },
  { id: "jupiter", label: "Jupiter", group: "DEX" },
  { id: "orca", label: "Orca", group: "DEX" },
  { id: "raydium", label: "Raydium", group: "DEX" },
  { id: "meteora", label: "Meteora", group: "DEX" },
  { id: "multihopper", label: "MultiHopper", group: "Router" },
  { id: "magicblock", label: "MagicBlock", group: "Privacy" },
  { id: "acedatacloud", label: "Ace Cloud", group: "Intel" },
];

const ACTION_KINDS: { id: ActionKind; label: string }[] = [
  { id: "yield_deposit", label: "Yield Deposit" },
  { id: "yield_withdraw", label: "Yield Withdraw" },
  { id: "swap_dca", label: "Spot Micro-DCA Swap" },
  { id: "route_transfer", label: "MultiHopper Route" },
  { id: "private_transfer", label: "MagicBlock Private" },
  { id: "ace_briefing", label: "Ace Intel Briefing" },
];

interface QuickTestScenario {
  id: string;
  label: string;
  tone: "emerald" | "rose" | "amber";
  action: ProposedActionInput;
  stateOverride?: Partial<ActionHistoryState>;
  killSwitch?: boolean;
  removeProtocol?: ProtocolId;
}

const QUICK_TESTS: QuickTestScenario[] = [
  {
    id: "valid-kamino",
    label: "Valid Kamino Deposit",
    tone: "emerald",
    action: {
      kind: "yield_deposit",
      protocol: "kamino",
      amountMicroUsdc: 4_000_000,
      estimatedSlippageBps: 5,
      estimatedGasLamports: 15_000,
      trmScreened: true,
      memo: "Scheduled Kamino core USDC deposit",
    },
    stateOverride: {
      dailySpentMicroUsdc: 2_000_000,
      currentSolGasLamports: 65_000_000,
      currentWeeklyDrawdownBps: 80,
    },
    killSwitch: false,
  },
  {
    id: "oversized-swap",
    label: "Oversized Swap",
    tone: "rose",
    action: {
      kind: "swap_dca",
      protocol: "jupiter",
      amountMicroUsdc: 18_000_000,
      estimatedSlippageBps: 25,
      estimatedGasLamports: 25_000,
      trmScreened: true,
      memo: "Attempted oversized SOL swap exceeding caps",
    },
    killSwitch: false,
  },
  {
    id: "high-slippage",
    label: "High Slippage",
    tone: "rose",
    action: {
      kind: "swap_dca",
      protocol: "orca",
      amountMicroUsdc: 2_500_000,
      estimatedSlippageBps: 240,
      estimatedGasLamports: 20_000,
      trmScreened: true,
      memo: "Thin-liquidity pool swap above slippage ceiling",
    },
    killSwitch: false,
  },
  {
    id: "unapproved-protocol",
    label: "Unapproved Protocol",
    tone: "rose",
    action: {
      kind: "swap_dca",
      protocol: "raydium",
      amountMicroUsdc: 2_000_000,
      estimatedSlippageBps: 20,
      estimatedGasLamports: 15_000,
      trmScreened: true,
      memo: "Swap on protocol temporarily removed from allowlist",
    },
    removeProtocol: "raydium",
    killSwitch: false,
  },
  {
    id: "breach-gas",
    label: "Breach Gas Floor",
    tone: "rose",
    action: {
      kind: "route_transfer",
      protocol: "multihopper",
      amountMicroUsdc: 1_500_000,
      estimatedSlippageBps: 0,
      estimatedGasLamports: 8_000_000,
      trmScreened: true,
      memo: "Transfer leaving SOL below reserve floor",
    },
    stateOverride: {
      currentSolGasLamports: 26_000_000,
    },
    killSwitch: false,
  },
  {
    id: "kill-switch",
    label: "Kill Switch On",
    tone: "rose",
    action: {
      kind: "yield_deposit",
      protocol: "kamino",
      amountMicroUsdc: 1_000_000,
      estimatedSlippageBps: 0,
      estimatedGasLamports: 10_000,
      trmScreened: true,
      memo: "Routine deposit blocked by emergency halt",
    },
    killSwitch: true,
  },
  {
    id: "missing-trm",
    label: "Unscreened Route",
    tone: "amber",
    action: {
      kind: "route_transfer",
      protocol: "multihopper",
      amountMicroUsdc: 2_000_000,
      estimatedSlippageBps: 0,
      estimatedGasLamports: 20_000,
      trmScreened: false,
      memo: "MultiHopper route without TRM Labs attestation",
    },
    killSwitch: false,
  },
  {
    id: "drawdown-trip",
    label: "Drawdown Breaker",
    tone: "rose",
    action: {
      kind: "swap_dca",
      protocol: "jupiter",
      amountMicroUsdc: 2_000_000,
      estimatedSlippageBps: 20,
      estimatedGasLamports: 15_000,
      trmScreened: true,
      memo: "Swap attempted after weekly drawdown tripped",
    },
    stateOverride: {
      currentWeeklyDrawdownBps: 720,
    },
    killSwitch: false,
  },
];

const BASELINE_HISTORY_STATE: ActionHistoryState = {
  dailySpentMicroUsdc: 2_000_000,
  currentSolGasLamports: 65_000_000,
  currentWeeklyDrawdownBps: 80,
  completedTxCountToday: 1,
};

export function MandateWorkbench() {
  const [policy, setPolicy] = useState<MandatePolicy>(() => ({
    ...DEFAULT_MANDATE_POLICY,
    allowedProtocols: [...DEFAULT_MANDATE_POLICY.allowedProtocols],
  }));

  const [sentimentScore, setSentimentScore] = useState<number>(15);
  const [highVolatility, setHighVolatility] = useState<boolean>(false);

  const [action, setAction] = useState<ProposedActionInput>({
    kind: "yield_deposit",
    protocol: "kamino",
    amountMicroUsdc: 4_000_000,
    estimatedSlippageBps: 10,
    estimatedGasLamports: 15_000,
    trmScreened: true,
    memo: "Scheduled Kamino core USDC deposit",
  });

  const [historyState, setHistoryState] = useState<ActionHistoryState>(() => ({
    ...BASELINE_HISTORY_STATE,
  }));

  const [activeQuickTest, setActiveQuickTest] = useState<string>("valid-kamino");
  const [exportedAtIso, setExportedAtIso] =
    useState<string>(CHALLENGE_START_ISO);

  // Hydration-safe export timestamp: deterministic on SSR & initial client render,
  // refreshed to current ISO timestamp after mount.
  useEffect(() => {
    setExportedAtIso(new Date().toISOString());
  }, []);

  const derivedRegime = useMemo(
    () => deriveRegimeFromSentiment(sentimentScore, highVolatility),
    [sentimentScore, highVolatility]
  );

  const evaluation = useMemo(
    () => evaluateAction(policy, action, historyState),
    [policy, action, historyState]
  );

  const allocationPlan = useMemo(
    () => computeAllocationPlan(policy.totalCapitalMicroUsdc, policy.regime),
    [policy.totalCapitalMicroUsdc, policy.regime]
  );

  const exportedJson = useMemo(
    () =>
      JSON.stringify(
        exportSteveCapitalMandateJson(policy, exportedAtIso),
        null,
        2
      ),
    [policy, exportedAtIso]
  );

  function applyPreset(key: "lean20" | "balanced30" | "enhanced50") {
    const preset = CAPITAL_PRESETS[key].policy;
    setPolicy({
      ...preset,
      allowedProtocols: [...preset.allowedProtocols],
    });
  }

  function toggleProtocol(proto: ProtocolId) {
    setPolicy((prev) => {
      const exists = prev.allowedProtocols.includes(proto);
      return {
        ...prev,
        allowedProtocols: exists
          ? prev.allowedProtocols.filter((p) => p !== proto)
          : [...prev.allowedProtocols, proto],
      };
    });
  }

  function runQuickTest(test: QuickTestScenario) {
    setActiveQuickTest(test.id);
    setAction({ ...test.action });
    setHistoryState({
      ...BASELINE_HISTORY_STATE,
      ...(test.stateOverride ?? {}),
    });
    setPolicy((prev) => {
      let allowed = [...prev.allowedProtocols];
      if (test.removeProtocol) {
        allowed = allowed.filter((p) => p !== test.removeProtocol);
      } else if (!allowed.includes(test.action.protocol)) {
        allowed.push(test.action.protocol);
      }
      return {
        ...prev,
        killSwitchActive:
          test.killSwitch !== undefined ? test.killSwitch : prev.killSwitchActive,
        allowedProtocols: allowed,
      };
    });
  }

  function resetDefaults() {
    setPolicy({
      ...DEFAULT_MANDATE_POLICY,
      allowedProtocols: [...DEFAULT_MANDATE_POLICY.allowedProtocols],
    });
    setHistoryState({ ...BASELINE_HISTORY_STATE });
    setAction(QUICK_TESTS[0].action);
    setActiveQuickTest("valid-kamino");
  }

  return (
    <div className="space-y-6">
      <ModeBanner
        mode="demo"
        compact
        message="Deterministic Mandate Engine runs live in-browser. Every violation code is exported directly into the Steve Capital Commander JSON guardrail config."
      />

      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F1F5F9] sm:text-2xl">
            Policy &amp; Mandate Guardrail Lab
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            Tune hard spending caps, slippage ceilings, SOL gas floors, drawdown
            circuit breakers, and test proposed agent actions before live
            deployment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["lean20", "balanced30", "enhanced50"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className="cursor-pointer rounded-lg border border-[#1E293B] bg-[#0E1525] px-3 py-1.5 font-mono text-xs font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-200"
            >
              {CAPITAL_PRESETS[key].label}
            </button>
          ))}
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-1.5 text-xs text-[#94A3B8] transition-colors hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main 2-column Workbench */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Policy Controls */}
        <div className="space-y-5 xl:col-span-6">
          <Card accent={policy.killSwitchActive ? "rose" : "emerald"}>
            <CardHeader
              title="Commander Hard Guardrails"
              subtitle="Adjust numeric caps and circuit breakers. All USDC values store as exact integer micro-USDC."
              badge={
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              }
            />

            {/* Emergency Kill Switch */}
            <div
              className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                policy.killSwitchActive
                  ? "border-rose-500/60 bg-rose-500/15"
                  : "border-[#1E293B] bg-[#090F1B]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <OctagonAlert
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    policy.killSwitchActive ? "text-rose-400" : "text-slate-400"
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <div className="text-xs font-semibold text-[#F1F5F9]">
                    Emergency Kill Switch
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Immediately blocks 100% of outbound transactions with{" "}
                    <code className="text-rose-300">KILL_SWITCH_ACTIVE</code>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={policy.killSwitchActive}
                onClick={() =>
                  setPolicy((p) => ({
                    ...p,
                    killSwitchActive: !p.killSwitchActive,
                  }))
                }
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  policy.killSwitchActive
                    ? "border-rose-400 bg-rose-500 text-white"
                    : "border-slate-700 bg-slate-800 text-slate-200 hover:border-rose-500/50"
                }`}
              >
                {policy.killSwitchActive ? "HALTED · CLICK TO ARM" : "ENGAGE HALT"}
              </button>
            </div>

            <div className="space-y-4">
              {/* Working Capital */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label htmlFor="capital-slider" className="text-slate-300">
                    Total Working Capital
                  </label>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      policy.totalCapitalMicroUsdc < 20_000_000
                        ? "text-amber-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {formatUsdc(policy.totalCapitalMicroUsdc)}
                  </span>
                </div>
                <input
                  id="capital-slider"
                  type="range"
                  min={10}
                  max={250}
                  step={1}
                  value={Math.round(fromMicroUsdc(policy.totalCapitalMicroUsdc))}
                  onChange={(e) =>
                    setPolicy((p) => ({
                      ...p,
                      totalCapitalMicroUsdc: toMicroUsdc(Number(e.target.value)),
                    }))
                  }
                  className="aegis-slider w-full"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-[#64748B]">
                  <span>10 USDC (triggers warning)</span>
                  <span>20 USDC min</span>
                  <span>250 USDC</span>
                </div>
              </div>

              {/* Regime Selector */}
              <div>
                <div className="mb-1.5 text-xs text-slate-300">
                  Active Market Regime
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    ["defensive", "balanced", "opportunistic"] as MarketRegime[]
                  ).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPolicy((p) => ({ ...p, regime: r }))}
                      className={`cursor-pointer rounded-lg border px-2.5 py-2 text-xs font-medium capitalize transition-colors ${
                        policy.regime === r
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                          : "border-[#1E293B] bg-[#090F1B] text-[#94A3B8] hover:text-white"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ace Sentiment -> Regime Helper */}
              <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-violet-200">
                    Ace Intel Sentiment Mapper
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-violet-300 tabular-nums">
                      Score: {sentimentScore > 0 ? `+${sentimentScore}` : sentimentScore}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPolicy((p) => ({ ...p, regime: derivedRegime }))
                      }
                      className="cursor-pointer rounded border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-100 hover:bg-violet-500/30"
                    >
                      Apply {derivedRegime}
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <input
                    aria-label="Sentiment score"
                    type="range"
                    min={-100}
                    max={100}
                    step={5}
                    value={sentimentScore}
                    onChange={(e) => setSentimentScore(Number(e.target.value))}
                    className="aegis-slider min-w-[140px] flex-1"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={highVolatility}
                      onChange={(e) => setHighVolatility(e.target.checked)}
                      className="h-3.5 w-3.5 accent-violet-500"
                    />
                    High Volatility
                  </label>
                </div>
              </div>

              {/* Numeric Slider Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="single-tx" className="text-slate-300">
                      Max Single TX
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatUsdc(policy.maxSingleTxMicroUsdc)}
                    </span>
                  </div>
                  <input
                    id="single-tx"
                    type="range"
                    min={1}
                    max={50}
                    step={0.5}
                    value={fromMicroUsdc(policy.maxSingleTxMicroUsdc)}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        maxSingleTxMicroUsdc: toMicroUsdc(Number(e.target.value)),
                      }))
                    }
                    className="aegis-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="daily-cap" className="text-slate-300">
                      Max Daily Spend
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatUsdc(policy.maxDailySpendMicroUsdc)}
                    </span>
                  </div>
                  <input
                    id="daily-cap"
                    type="range"
                    min={2}
                    max={100}
                    step={1}
                    value={fromMicroUsdc(policy.maxDailySpendMicroUsdc)}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        maxDailySpendMicroUsdc: toMicroUsdc(Number(e.target.value)),
                      }))
                    }
                    className="aegis-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="slippage-bps" className="text-slate-300">
                      Max Slippage
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {policy.maxSlippageBps} bps ({formatBps(policy.maxSlippageBps)})
                    </span>
                  </div>
                  <input
                    id="slippage-bps"
                    type="range"
                    min={5}
                    max={300}
                    step={5}
                    value={policy.maxSlippageBps}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        maxSlippageBps: Number(e.target.value),
                      }))
                    }
                    className="aegis-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="gas-floor" className="text-slate-300">
                      SOL Gas Floor
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatSol(policy.minSolGasReserveLamports, 3)}
                    </span>
                  </div>
                  <input
                    id="gas-floor"
                    type="range"
                    min={0.005}
                    max={0.2}
                    step={0.005}
                    value={policy.minSolGasReserveLamports / LAMPORTS_PER_SOL}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        minSolGasReserveLamports: Math.round(
                          Number(e.target.value) * LAMPORTS_PER_SOL
                        ),
                      }))
                    }
                    className="aegis-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="drawdown-bps" className="text-slate-300">
                      Weekly Drawdown Breaker
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatBps(policy.maxWeeklyDrawdownBps)}
                    </span>
                  </div>
                  <input
                    id="drawdown-bps"
                    type="range"
                    min={100}
                    max={2000}
                    step={25}
                    value={policy.maxWeeklyDrawdownBps}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        maxWeeklyDrawdownBps: Number(e.target.value),
                      }))
                    }
                    className="aegis-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="cooldown-min" className="text-slate-300">
                      Reverse-Swap Cooldown
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {policy.reverseSwapCooldownMinutes}m (
                      {(policy.reverseSwapCooldownMinutes / 60).toFixed(1)}h)
                    </span>
                  </div>
                  <input
                    id="cooldown-min"
                    type="range"
                    min={60}
                    max={2880}
                    step={60}
                    value={policy.reverseSwapCooldownMinutes}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        reverseSwapCooldownMinutes: Number(e.target.value),
                      }))
                    }
                    className="aegis-slider w-full"
                  />
                </div>
              </div>

              {/* Dust floor + TRM screening */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#090F1B] p-3">
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="dust-input" className="text-slate-300">
                    Dust Floor (USDC):
                  </label>
                  <input
                    id="dust-input"
                    type="number"
                    min={0.05}
                    max={10}
                    step={0.05}
                    value={fromMicroUsdc(policy.minRouteTransferMicroUsdc)}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        minRouteTransferMicroUsdc: Math.max(
                          0,
                          toMicroUsdc(Number(e.target.value) || 0)
                        ),
                      }))
                    }
                    className="w-20 rounded-md border border-[#1E293B] bg-[#0E1525] px-2 py-1 font-mono text-xs text-slate-100"
                  />
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={policy.requireTrmScreening}
                    onChange={(e) =>
                      setPolicy((p) => ({
                        ...p,
                        requireTrmScreening: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-cyan-500"
                  />
                  <span>Require TRM Labs Screening</span>
                </label>
              </div>

              {/* Protocol Allowlist */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-slate-300">Protocol Allowlist</span>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {policy.allowedProtocols.length}/{ALL_PROTOCOLS.length} enabled
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_PROTOCOLS.map((proto) => {
                    const enabled = policy.allowedProtocols.includes(proto.id);
                    return (
                      <button
                        key={proto.id}
                        type="button"
                        onClick={() => toggleProtocol(proto.id)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          enabled
                            ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-200"
                            : "border-[#1E293B] bg-[#090F1B] text-slate-500 line-through hover:text-slate-300"
                        }`}
                      >
                        {proto.label}
                        <span className="ml-1.5 text-[10px] opacity-70">
                          {proto.group}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Test Action Gate Workbench */}
        <div className="space-y-5 xl:col-span-6">
          <Card accent={evaluation.allowed ? "emerald" : "rose"}>
            <CardHeader
              title="Test Action Gate"
              subtitle="Simulate any proposed sub-agent transaction against all 10 deterministic PolicyViolationCodes."
              badge={
                <Badge tone={evaluation.allowed ? "emerald" : "rose"} dot>
                  {evaluation.allowed ? "ALLOWED" : "BLOCKED"}
                </Badge>
              }
            />

            {/* Quick-test preset pills */}
            <div className="mb-4">
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                <Zap className="h-3 w-3 text-amber-400" aria-hidden="true" />
                <span>One-Click Stress Tests</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TESTS.map((test) => {
                  const active = activeQuickTest === test.id;
                  return (
                    <button
                      key={test.id}
                      type="button"
                      onClick={() => runQuickTest(test)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? test.tone === "emerald"
                            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                            : test.tone === "amber"
                            ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
                            : "border-rose-400/60 bg-rose-500/20 text-rose-100"
                          : "border-[#1E293B] bg-[#090F1B] text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      {test.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Verdict Banner */}
            <div
              className={`rounded-xl border p-4 ${
                evaluation.allowed
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-rose-500/45 bg-rose-500/12"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {evaluation.allowed ? (
                    <ShieldCheck className="h-6 w-6 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-6 w-6 text-rose-400" />
                  )}
                  <div>
                    <div
                      className={`font-mono text-sm font-bold tracking-wide uppercase ${
                        evaluation.allowed ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {evaluation.allowed
                        ? "PASS — ACTION AUTHORIZED"
                        : `BLOCKED — ${evaluation.blockingCount} HARD VIOLATION${
                            evaluation.blockingCount === 1 ? "" : "S"
                          }`}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {evaluation.summary}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#1E293B] bg-[#070B12]/80 px-3 py-1.5 text-right">
                  <div className="text-[10px] tracking-wider text-[#94A3B8] uppercase">
                    Risk Score
                  </div>
                  <div
                    className={`font-mono text-lg font-bold tabular-nums ${
                      evaluation.riskScore >= 60
                        ? "text-rose-400"
                        : evaluation.riskScore >= 30
                        ? "text-amber-300"
                        : "text-emerald-400"
                    }`}
                  >
                    {evaluation.riskScore}
                    <span className="text-xs font-normal text-slate-500">/100</span>
                  </div>
                </div>
              </div>

              {evaluation.violations.length > 0 ? (
                <ul className="mt-3.5 space-y-2 border-t border-white/10 pt-3">
                  {evaluation.violations.map((v, idx) => (
                    <li
                      key={`${v.code}-${idx}`}
                      className="flex items-start gap-2 rounded-lg border border-white/8 bg-[#070B12]/70 p-2.5 text-xs"
                    >
                      {v.severity === "block" ? (
                        <OctagonAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <code
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              v.severity === "block"
                                ? "bg-rose-500/20 text-rose-200"
                                : "bg-amber-500/20 text-amber-200"
                            }`}
                          >
                            {v.code}
                          </code>
                          {v.actual !== undefined && v.limit !== undefined ? (
                            <span className="font-mono text-[10px] text-[#94A3B8] tabular-nums">
                              actual: {String(v.actual)} · limit: {String(v.limit)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-slate-300">{v.message}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3 flex items-center gap-2 border-t border-emerald-500/20 pt-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Zero blocking violations or warnings triggered.</span>
                </div>
              )}
            </div>

            {/* Editable Proposed Action & Context */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Action Kind</span>
                <select
                  value={action.kind}
                  onChange={(e) =>
                    setAction((a) => ({
                      ...a,
                      kind: e.target.value as ActionKind,
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 text-xs text-slate-100"
                >
                  {ACTION_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Target Protocol</span>
                <select
                  value={action.protocol}
                  onChange={(e) =>
                    setAction((a) => ({
                      ...a,
                      protocol: e.target.value as ProtocolId,
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 text-xs text-slate-100"
                >
                  {ALL_PROTOCOLS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.id})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Amount (USDC)</span>
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={fromMicroUsdc(action.amountMicroUsdc)}
                  onChange={(e) =>
                    setAction((a) => ({
                      ...a,
                      amountMicroUsdc: Math.max(
                        0,
                        toMicroUsdc(Number(e.target.value) || 0)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  Estimated Slippage (bps)
                </span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step={5}
                  value={action.estimatedSlippageBps ?? 0}
                  onChange={(e) =>
                    setAction((a) => ({
                      ...a,
                      estimatedSlippageBps: Math.max(
                        0,
                        Math.min(10_000, Math.round(Number(e.target.value) || 0))
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  Already Spent Today (USDC)
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={fromMicroUsdc(historyState.dailySpentMicroUsdc)}
                  onChange={(e) =>
                    setHistoryState((s) => ({
                      ...s,
                      dailySpentMicroUsdc: Math.max(
                        0,
                        toMicroUsdc(Number(e.target.value) || 0)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  Current Weekly Drawdown (bps)
                </span>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  step={10}
                  value={historyState.currentWeeklyDrawdownBps}
                  onChange={(e) =>
                    setHistoryState((s) => ({
                      ...s,
                      currentWeeklyDrawdownBps: Math.max(
                        0,
                        Math.min(10_000, Math.round(Number(e.target.value) || 0))
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  Current SOL Gas Balance (SOL)
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.005}
                  value={Number(
                    (historyState.currentSolGasLamports / LAMPORTS_PER_SOL).toFixed(
                      4
                    )
                  )}
                  onChange={(e) =>
                    setHistoryState((s) => ({
                      ...s,
                      currentSolGasLamports: Math.max(
                        0,
                        Math.round((Number(e.target.value) || 0) * LAMPORTS_PER_SOL)
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </label>

              <div className="flex items-end pb-1.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(action.trmScreened)}
                    onChange={(e) =>
                      setAction((a) => ({ ...a, trmScreened: e.target.checked }))
                    }
                    className="h-4 w-4 accent-cyan-500"
                  />
                  <span>TRM Labs Screened Destination</span>
                </label>
              </div>
            </div>
          </Card>

          {/* Steve Capital JSON Export */}
          <Card>
            <CardHeader
              title="Steve Capital Mandate JSON Export"
              subtitle="Ready to paste directly into your AegisFlow Commander guardrail configuration."
              action={
                <div className="flex items-center gap-2">
                  <CopyButton
                    text={exportedJson}
                    label="Copy JSON"
                    variant="emerald"
                    size="xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        "aegisflow-mandate.json",
                        exportedJson,
                        "application/json"
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-slate-600"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>Download</span>
                  </button>
                </div>
              }
            />
            <pre className="max-h-64 overflow-auto rounded-xl border border-[#1E293B] bg-[#070B12] p-3 font-mono text-[11px] leading-relaxed text-emerald-200/90">
              {exportedJson}
            </pre>
          </Card>
        </div>
      </div>

      {/* Live Resulting Allocation Bar */}
      <Card>
        <CardHeader
          title="Resulting Capital Split"
          subtitle="Updates dynamically from your active Total Working Capital and Market Regime above."
        />
        <AllocationBar plan={allocationPlan} />
      </Card>
    </div>
  );
}
