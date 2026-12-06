import { formatBps, formatSol, formatUsdc } from "../format";
import {
  MIN_BOUNTY_CAPITAL_MICRO_USDC,
  ProposedActionSchema,
  USDC_MINT_MAINNET,
  type ActionHistoryState,
  type MandatePolicy,
  type MarketRegime,
  type PolicyEvaluationResult,
  type PolicyViolation,
  type ProposedActionInput,
  type SteveCapitalMandateExport,
} from "../types";

/**
 * Evaluates a proposed agent action against all 10 deterministic mandate
 * guardrails and circuit breakers. Pure and side-effect free.
 */
export function evaluateAction(
  policy: MandatePolicy,
  actionInput: ProposedActionInput,
  state: ActionHistoryState
): PolicyEvaluationResult {
  const action = ProposedActionSchema.parse(actionInput);
  const violations: PolicyViolation[] = [];

  // 1. Emergency Kill Switch
  if (policy.killSwitchActive) {
    violations.push({
      code: "KILL_SWITCH_ACTIVE",
      severity: "block",
      field: "killSwitchActive",
      actual: true,
      limit: false,
      message:
        "Emergency kill switch is active. All autonomous executions are paused until re-enabled by the owner wallet.",
    });
  }

  // 2. Minimum Steve Capital Main Bounty capital threshold (advisory warning)
  if (policy.totalCapitalMicroUsdc < MIN_BOUNTY_CAPITAL_MICRO_USDC) {
    violations.push({
      code: "BELOW_MINIMUM_BOUNTY_CAPITAL",
      severity: "warning",
      field: "totalCapitalMicroUsdc",
      actual: policy.totalCapitalMicroUsdc,
      limit: MIN_BOUNTY_CAPITAL_MICRO_USDC,
      message: `Treasury capital (${formatUsdc(policy.totalCapitalMicroUsdc)}) is below the ${formatUsdc(MIN_BOUNTY_CAPITAL_MICRO_USDC)} minimum required for Main Bounty qualification.`,
    });
  }

  // 3. Protocol allowlist enforcement
  if (!policy.allowedProtocols.includes(action.protocol)) {
    violations.push({
      code: "PROTOCOL_NOT_ALLOWLISTED",
      severity: "block",
      field: "protocol",
      actual: action.protocol,
      limit: policy.allowedProtocols.join(", "),
      message: `Protocol "${action.protocol}" is not in the Commander allowlist (${policy.allowedProtocols.length > 0 ? policy.allowedProtocols.join(", ") : "empty"}).`,
    });
  }

  // 4. Single-transaction spend cap
  if (action.amountMicroUsdc > policy.maxSingleTxMicroUsdc) {
    violations.push({
      code: "EXCEEDS_SINGLE_TX_CAP",
      severity: "block",
      field: "amountMicroUsdc",
      actual: action.amountMicroUsdc,
      limit: policy.maxSingleTxMicroUsdc,
      message: `Action amount (${formatUsdc(action.amountMicroUsdc)}) exceeds single-tx mandate cap of ${formatUsdc(policy.maxSingleTxMicroUsdc)}.`,
    });
  }

  // 5. Rolling daily spend cap
  const projectedDailySpend = state.dailySpentMicroUsdc + action.amountMicroUsdc;
  if (projectedDailySpend > policy.maxDailySpendMicroUsdc) {
    violations.push({
      code: "EXCEEDS_DAILY_SPEND_CAP",
      severity: "block",
      field: "dailySpentMicroUsdc",
      actual: projectedDailySpend,
      limit: policy.maxDailySpendMicroUsdc,
      message: `Projected daily spend (${formatUsdc(projectedDailySpend)}) exceeds daily cap of ${formatUsdc(policy.maxDailySpendMicroUsdc)}.`,
    });
  }

  // 6. Slippage tolerance ceiling
  if (action.estimatedSlippageBps > policy.maxSlippageBps) {
    violations.push({
      code: "EXCEEDS_MAX_SLIPPAGE",
      severity: "block",
      field: "estimatedSlippageBps",
      actual: action.estimatedSlippageBps,
      limit: policy.maxSlippageBps,
      message: `Estimated slippage (${formatBps(action.estimatedSlippageBps)}) exceeds max allowed slippage of ${formatBps(policy.maxSlippageBps)}.`,
    });
  }

  // 7. SOL gas reserve floor
  const remainingGasLamports =
    state.currentSolGasLamports - action.estimatedGasLamports;
  if (remainingGasLamports < policy.minSolGasReserveLamports) {
    violations.push({
      code: "BREACHES_SOL_GAS_FLOOR",
      severity: "block",
      field: "currentSolGasLamports",
      actual: remainingGasLamports,
      limit: policy.minSolGasReserveLamports,
      message: `Post-tx SOL gas reserve (${formatSol(Math.max(0, remainingGasLamports))}) would drop below the mandatory floor of ${formatSol(policy.minSolGasReserveLamports)}.`,
    });
  }

  // 8. Weekly drawdown circuit breaker
  const drawdownTriggered =
    policy.maxWeeklyDrawdownBps > 0
      ? state.currentWeeklyDrawdownBps >= policy.maxWeeklyDrawdownBps
      : state.currentWeeklyDrawdownBps > 0;
  if (drawdownTriggered) {
    violations.push({
      code: "DRAWDOWN_CIRCUIT_BREAKER",
      severity: "block",
      field: "currentWeeklyDrawdownBps",
      actual: state.currentWeeklyDrawdownBps,
      limit: policy.maxWeeklyDrawdownBps,
      message: `Weekly drawdown (${formatBps(state.currentWeeklyDrawdownBps)}) tripped the ${formatBps(policy.maxWeeklyDrawdownBps)} circuit breaker. Only manual owner recovery is permitted.`,
    });
  }

  // 9. On-chain dust threshold (exempts off-chain Ace Data Cloud paid MCP calls)
  if (
    action.kind !== "ace_briefing" &&
    action.amountMicroUsdc < policy.minRouteTransferMicroUsdc
  ) {
    violations.push({
      code: "BELOW_DUST_THRESHOLD",
      severity: "block",
      field: "amountMicroUsdc",
      actual: action.amountMicroUsdc,
      limit: policy.minRouteTransferMicroUsdc,
      message: `Action amount (${formatUsdc(action.amountMicroUsdc)}) is below the anti-dust minimum of ${formatUsdc(policy.minRouteTransferMicroUsdc)}.`,
    });
  }

  // 10. TRM Labs compliance screening requirement for MultiHopper / route transfers
  const requiresTrm =
    policy.requireTrmScreening &&
    (action.protocol === "multihopper" || action.kind === "route_transfer");
  if (requiresTrm && action.trmScreened !== true) {
    violations.push({
      code: "TRM_SCREENING_REQUIRED",
      severity: "block",
      field: "trmScreened",
      actual: action.trmScreened ?? false,
      limit: true,
      message:
        "MultiHopper routing requires verified TRM Labs screening before submitting Token-2022 wrapper transfers.",
    });
  }

  const blockingCount = violations.filter((v) => v.severity === "block").length;
  const warningCount = violations.filter(
    (v) => v.severity === "warning"
  ).length;
  const allowed = blockingCount === 0;

  // Deterministic utilization + violation risk score (0..100)
  const txRatio =
    policy.maxSingleTxMicroUsdc > 0
      ? Math.min(1, action.amountMicroUsdc / policy.maxSingleTxMicroUsdc)
      : 1;
  const dailyRatio =
    policy.maxDailySpendMicroUsdc > 0
      ? Math.min(1, projectedDailySpend / policy.maxDailySpendMicroUsdc)
      : 1;
  const slippageRatio =
    policy.maxSlippageBps > 0
      ? Math.min(1, action.estimatedSlippageBps / policy.maxSlippageBps)
      : action.estimatedSlippageBps > 0
        ? 1
        : 0;
  const drawdownRatio =
    policy.maxWeeklyDrawdownBps > 0
      ? Math.min(
          1,
          state.currentWeeklyDrawdownBps / policy.maxWeeklyDrawdownBps
        )
      : state.currentWeeklyDrawdownBps > 0
        ? 1
        : 0;

  const utilizationRisk =
    txRatio * 12 + dailyRatio * 12 + slippageRatio * 8 + drawdownRatio * 13;
  const penaltyRisk =
    blockingCount * 24 +
    warningCount * 10 +
    (policy.killSwitchActive ? 30 : 0);
  const riskScore = Math.max(
    0,
    Math.min(100, Math.round(utilizationRisk + penaltyRisk))
  );

  const evaluatedAtIso = action.timestampIso ?? new Date().toISOString();

  let summary: string;
  if (allowed && warningCount === 0) {
    summary = `APPROVED — ${action.kind} on ${action.protocol} (${formatUsdc(action.amountMicroUsdc)}) satisfies all mandate guardrails.`;
  } else if (allowed) {
    summary = `APPROVED WITH ${warningCount} WARNING${warningCount === 1 ? "" : "S"} — ${violations.map((v) => v.code).join(", ")}.`;
  } else {
    const blockingCodes = violations
      .filter((v) => v.severity === "block")
      .map((v) => v.code)
      .join(", ");
    summary = `BLOCKED (${blockingCount} violation${blockingCount === 1 ? "" : "s"}) — ${blockingCodes}.`;
  }

  return {
    allowed,
    violations,
    blockingCount,
    warningCount,
    riskScore,
    evaluatedAtIso,
    summary,
  };
}

/**
 * Maps an Ace Data Cloud market sentiment score (`-100..+100`) and optional
 * high-volatility flag into AegisFlow's 3-state treasury regime.
 */
export function deriveRegimeFromSentiment(
  sentimentScore: number,
  highVolatility = false
): MarketRegime {
  const clamped = Number.isFinite(sentimentScore)
    ? Math.max(-100, Math.min(100, sentimentScore))
    : 0;

  if (highVolatility || clamped <= -20) {
    return "defensive";
  }
  if (clamped >= 40) {
    return "opportunistic";
  }
  return "balanced";
}

/**
 * Exports a structured Steve Capital-compatible guardrail document with exact
 * micro-USDC, lamport, and anti-abuse policy declarations.
 */
export function exportSteveCapitalMandateJson(
  policy: MandatePolicy,
  exportedAtIso: string = new Date().toISOString()
): SteveCapitalMandateExport {
  return {
    schemaVersion: "1.0.0",
    agentName: "AegisFlow Commander",
    network: "solana-mainnet-beta",
    usdcMint: USDC_MINT_MAINNET,
    exportedAtIso,
    regime: policy.regime,
    guardrails: {
      totalCapitalUsdc: formatUsdc(policy.totalCapitalMicroUsdc, 2),
      totalCapitalMicroUsdc: policy.totalCapitalMicroUsdc,
      maxSingleTxUsdc: formatUsdc(policy.maxSingleTxMicroUsdc, 2),
      maxSingleTxMicroUsdc: policy.maxSingleTxMicroUsdc,
      maxDailySpendUsdc: formatUsdc(policy.maxDailySpendMicroUsdc, 2),
      maxDailySpendMicroUsdc: policy.maxDailySpendMicroUsdc,
      maxSlippageBps: policy.maxSlippageBps,
      minSolGasReserveSol: formatSol(policy.minSolGasReserveLamports, 4),
      minSolGasReserveLamports: policy.minSolGasReserveLamports,
      maxWeeklyDrawdownBps: policy.maxWeeklyDrawdownBps,
      reverseSwapCooldownMinutes: policy.reverseSwapCooldownMinutes,
      minRouteTransferMicroUsdc: policy.minRouteTransferMicroUsdc,
      requireTrmScreening: policy.requireTrmScreening,
      killSwitchActive: policy.killSwitchActive,
    },
    allowedProtocols: [...policy.allowedProtocols],
    antiAbusePolicy: {
      enforceStrictDag: true,
      prohibitCircularTransfers: true,
      prohibitSelfTransfers: true,
      countMultiHopPrincipalOnce: true,
      prohibitWashTrading: true,
    },
  };
}
