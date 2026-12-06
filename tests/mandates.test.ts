import { describe, expect, it } from "vitest";
import {
  deriveRegimeFromSentiment,
  evaluateAction,
  exportSteveCapitalMandateJson,
} from "../src/lib/engine/mandates";
import {
  formatBps,
  formatCountdown,
  formatSignedUsdc,
  formatSol,
  formatUsd,
  formatUsdc,
  fromMicroUsdc,
  shortenAddress,
  toMicroUsdc,
} from "../src/lib/format";
import { DEFAULT_MANDATE_POLICY } from "../src/lib/presets";
import {
  PolicyEvaluationResultSchema,
  USDC_MINT_MAINNET,
  type ActionHistoryState,
  type MandatePolicy,
  type PolicyViolationCode,
  type ProposedActionInput,
} from "../src/lib/types";

const BASE_STATE: ActionHistoryState = {
  dailySpentMicroUsdc: 2_000_000,
  currentSolGasLamports: 35_000_000, // 0.035 SOL (floor is 0.025 SOL)
  currentWeeklyDrawdownBps: 100, // 1.00% (breaker is 5.00%)
  completedTxCountToday: 1,
};

const VALID_KAMINO_ACTION: ProposedActionInput = {
  kind: "yield_deposit",
  protocol: "kamino",
  amountMicroUsdc: 3_000_000,
  estimatedSlippageBps: 0,
  estimatedGasLamports: 15_000,
  timestampIso: "2026-12-10T12:00:00Z",
};

function codesOf(res: ReturnType<typeof evaluateAction>): PolicyViolationCode[] {
  return res.violations.map((v) => v.code);
}

describe("mandates.evaluateAction — all 10 deterministic guardrails", () => {
  it("approves a valid Kamino deposit with zero violations", () => {
    const res = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      VALID_KAMINO_ACTION,
      BASE_STATE
    );
    expect(PolicyEvaluationResultSchema.safeParse(res).success).toBe(true);
    expect(res.allowed).toBe(true);
    expect(res.blockingCount).toBe(0);
    expect(res.warningCount).toBe(0);
    expect(res.violations).toHaveLength(0);
    expect(res.evaluatedAtIso).toBe("2026-12-10T12:00:00Z");
    expect(res.summary).toContain("APPROVED");
  });

  it("1. blocks when KILL_SWITCH_ACTIVE is true", () => {
    const policy: MandatePolicy = {
      ...DEFAULT_MANDATE_POLICY,
      killSwitchActive: true,
    };
    const res = evaluateAction(policy, VALID_KAMINO_ACTION, BASE_STATE);
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("KILL_SWITCH_ACTIVE");
    expect(res.riskScore).toBeGreaterThanOrEqual(50);
  });

  it("2. emits advisory warning BELOW_MINIMUM_BOUNTY_CAPITAL (< 20 USDC)", () => {
    const policy: MandatePolicy = {
      ...DEFAULT_MANDATE_POLICY,
      totalCapitalMicroUsdc: 19_999_999,
    };
    const res = evaluateAction(policy, VALID_KAMINO_ACTION, BASE_STATE);
    expect(res.allowed).toBe(true);
    expect(res.warningCount).toBe(1);
    expect(codesOf(res)).toContain("BELOW_MINIMUM_BOUNTY_CAPITAL");
  });

  it("3. blocks PROTOCOL_NOT_ALLOWLISTED", () => {
    const policy: MandatePolicy = {
      ...DEFAULT_MANDATE_POLICY,
      allowedProtocols: ["kamino", "jupiter"],
    };
    const res = evaluateAction(
      policy,
      { ...VALID_KAMINO_ACTION, kind: "swap_dca", protocol: "raydium" },
      BASE_STATE
    );
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("PROTOCOL_NOT_ALLOWLISTED");
  });

  it("4. blocks EXCEEDS_SINGLE_TX_CAP", () => {
    const res = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      { ...VALID_KAMINO_ACTION, amountMicroUsdc: 6_000_001 },
      BASE_STATE
    );
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("EXCEEDS_SINGLE_TX_CAP");
  });

  it("5. blocks EXCEEDS_DAILY_SPEND_CAP", () => {
    const res = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      { ...VALID_KAMINO_ACTION, amountMicroUsdc: 5_000_000 },
      { ...BASE_STATE, dailySpentMicroUsdc: 5_000_001 }
    );
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("EXCEEDS_DAILY_SPEND_CAP");
  });

  it("6. blocks EXCEEDS_MAX_SLIPPAGE", () => {
    const res = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      {
        ...VALID_KAMINO_ACTION,
        kind: "swap_dca",
        protocol: "jupiter",
        estimatedSlippageBps: 51,
      },
      BASE_STATE
    );
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("EXCEEDS_MAX_SLIPPAGE");
  });

  it("7. blocks BREACHES_SOL_GAS_FLOOR", () => {
    const res = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      { ...VALID_KAMINO_ACTION, estimatedGasLamports: 100_000 },
      { ...BASE_STATE, currentSolGasLamports: 25_050_000 }
    );
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("BREACHES_SOL_GAS_FLOOR");
  });

  it("8. blocks DRAWDOWN_CIRCUIT_BREAKER at or above weekly limit", () => {
    const res = evaluateAction(DEFAULT_MANDATE_POLICY, VALID_KAMINO_ACTION, {
      ...BASE_STATE,
      currentWeeklyDrawdownBps: 500,
    });
    expect(res.allowed).toBe(false);
    expect(codesOf(res)).toContain("DRAWDOWN_CIRCUIT_BREAKER");
  });

  it("9. blocks BELOW_DUST_THRESHOLD for on-chain actions but exempts ace_briefing", () => {
    const dustRoute = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      {
        kind: "route_transfer",
        protocol: "multihopper",
        amountMicroUsdc: 499_999,
        trmScreened: true,
      },
      BASE_STATE
    );
    expect(dustRoute.allowed).toBe(false);
    expect(codesOf(dustRoute)).toContain("BELOW_DUST_THRESHOLD");

    const aceCall = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      {
        kind: "ace_briefing",
        protocol: "acedatacloud",
        amountMicroUsdc: 50_000, // $0.05 SERP query
      },
      BASE_STATE
    );
    expect(aceCall.allowed).toBe(true);
    expect(codesOf(aceCall)).not.toContain("BELOW_DUST_THRESHOLD");
  });

  it("10. blocks TRM_SCREENING_REQUIRED on unscreened MultiHopper route", () => {
    const unscreened = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      {
        kind: "route_transfer",
        protocol: "multihopper",
        amountMicroUsdc: 1_500_000,
        trmScreened: false,
      },
      BASE_STATE
    );
    expect(unscreened.allowed).toBe(false);
    expect(codesOf(unscreened)).toContain("TRM_SCREENING_REQUIRED");

    const screened = evaluateAction(
      DEFAULT_MANDATE_POLICY,
      {
        kind: "route_transfer",
        protocol: "multihopper",
        amountMicroUsdc: 1_500_000,
        trmScreened: true,
      },
      BASE_STATE
    );
    expect(screened.allowed).toBe(true);
  });

  it("accumulates multiple simultaneous violations deterministically", () => {
    const badPolicy: MandatePolicy = {
      ...DEFAULT_MANDATE_POLICY,
      killSwitchActive: true,
      totalCapitalMicroUsdc: 10_000_000,
      allowedProtocols: ["kamino"],
    };
    const res = evaluateAction(
      badPolicy,
      {
        kind: "route_transfer",
        protocol: "multihopper",
        amountMicroUsdc: 9_000_000,
        estimatedSlippageBps: 200,
        estimatedGasLamports: 5_000_000,
        trmScreened: false,
      },
      {
        dailySpentMicroUsdc: 9_000_000,
        currentSolGasLamports: 10_000_000,
        currentWeeklyDrawdownBps: 800,
      }
    );
    expect(res.allowed).toBe(false);
    expect(res.blockingCount).toBe(8);
    expect(res.warningCount).toBe(1);
    expect(res.riskScore).toBe(100);
  });
});

describe("mandates.deriveRegimeFromSentiment", () => {
  it("maps calm sentiment into defensive (<= -20) / balanced (-19..+39) / opportunistic (>= +40)", () => {
    expect(deriveRegimeFromSentiment(-80)).toBe("defensive");
    expect(deriveRegimeFromSentiment(-20)).toBe("defensive");
    expect(deriveRegimeFromSentiment(-19)).toBe("balanced");
    expect(deriveRegimeFromSentiment(0)).toBe("balanced");
    expect(deriveRegimeFromSentiment(39)).toBe("balanced");
    expect(deriveRegimeFromSentiment(40)).toBe("opportunistic");
    expect(deriveRegimeFromSentiment(95)).toBe("opportunistic");
  });

  it("forces defensive regime under high volatility regardless of sentiment", () => {
    expect(deriveRegimeFromSentiment(90, true)).toBe("defensive");
    expect(deriveRegimeFromSentiment(40, true)).toBe("defensive");
    expect(deriveRegimeFromSentiment(15, true)).toBe("defensive");
    expect(deriveRegimeFromSentiment(-10, true)).toBe("defensive");
  });
});

describe("mandates.exportSteveCapitalMandateJson", () => {
  it("emits canonical mainnet USDC mint and anti-abuse flags", () => {
    const exported = exportSteveCapitalMandateJson(
      DEFAULT_MANDATE_POLICY,
      "2026-12-06T00:00:00Z"
    );
    expect(exported.network).toBe("solana-mainnet-beta");
    expect(exported.usdcMint).toBe(USDC_MINT_MAINNET);
    expect(exported.guardrails.totalCapitalUsdc).toBe("30.00 USDC");
    expect(exported.guardrails.minSolGasReserveSol).toBe("0.0250 SOL");
    expect(exported.antiAbusePolicy).toEqual({
      enforceStrictDag: true,
      prohibitCircularTransfers: true,
      prohibitSelfTransfers: true,
      countMultiHopPrincipalOnce: true,
      prohibitWashTrading: true,
    });
  });
});

describe("format.ts pure integer helpers", () => {
  it("converts and formats micro-USDC without float drift", () => {
    expect(toMicroUsdc(0.1 + 0.2)).toBe(300_000);
    expect(toMicroUsdc(123.456789)).toBe(123_456_789);
    expect(toMicroUsdc(-5)).toBe(0);
    expect(Object.is(toMicroUsdc(-0), 0)).toBe(true);
    expect(() => toMicroUsdc(Number.NaN)).toThrow(RangeError);
    expect(fromMicroUsdc(30_000_000)).toBe(30);

    expect(formatUsdc(30_000_000)).toBe("30.00 USDC");
    expect(formatUsdc(1_234_565_000)).toBe("1,234.57 USDC");
    expect(formatUsd(30_000_000)).toBe("$30.00");
    expect(formatSignedUsdc(1_250_000)).toBe("+1.25 USDC");
    expect(formatSignedUsdc(-400_000)).toBe("-0.40 USDC");
    expect(formatSignedUsdc(0)).toBe("0.00 USDC");
    expect(formatSol(25_000_000)).toBe("0.0250 SOL");
    expect(formatBps(50)).toBe("0.50%");
    expect(formatBps(780)).toBe("7.80%");
    expect(shortenAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(
      "EPjF...Dt1v"
    );
  });

  it("formats deterministic countdowns and handles expiration", () => {
    const deadline = "2026-12-24T22:59:00Z";
    const before = Date.parse("2026-12-23T21:57:55Z");
    const cd = formatCountdown(deadline, before);
    expect(cd).toEqual({
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 5,
      expired: false,
      label: "1d 01h 01m 05s",
    });

    const after = Date.parse("2026-12-25T00:00:00Z");
    expect(formatCountdown(deadline, after).expired).toBe(true);
    expect(formatCountdown(deadline, after).label).toBe("Expired");
  });
});
