import { describe, expect, it } from "vitest";
import { runTreasurySimulation } from "../src/lib/engine/simulator";
import {
  SimulationResultSchema,
  type MarketRegime,
  type SimulationScenario,
} from "../src/lib/types";

const SCENARIOS: SimulationScenario[] = [
  "sideways",
  "sol_rally",
  "sol_pullback",
  "volatile",
];
const REGIMES: MarketRegime[] = ["defensive", "balanced", "opportunistic"];

describe("simulator.runTreasurySimulation", () => {
  it("is 100% deterministic (byte-identical) across all 4 scenarios x 3 regimes", () => {
    for (const scenario of SCENARIOS) {
      for (const regime of REGIMES) {
        const params = {
          totalCapitalMicroUsdc: 30_000_000,
          regime,
          scenario,
          days: 18,
        };
        const runA = runTreasurySimulation(params);
        const runB = runTreasurySimulation(params);

        expect(JSON.stringify(runA)).toBe(JSON.stringify(runB));
        expect(SimulationResultSchema.safeParse(runA).success).toBe(true);
        expect(runA.series).toHaveLength(18);
        expect(runA.series[0].day).toBe(1);
        expect(runA.series[0].dateIso).toBe("2026-12-06");
        expect(runA.series[0].solPriceUsd).toBe(180);
        expect(runA.series[17].day).toBe(18);
      }
    }
  });

  it("orders final portfolio value sensibly: sol_rally > sideways > sol_pullback", () => {
    const rally = runTreasurySimulation({
      totalCapitalMicroUsdc: 30_000_000,
      regime: "balanced",
      scenario: "sol_rally",
    });
    const sideways = runTreasurySimulation({
      totalCapitalMicroUsdc: 30_000_000,
      regime: "balanced",
      scenario: "sideways",
    });
    const pullback = runTreasurySimulation({
      totalCapitalMicroUsdc: 30_000_000,
      regime: "balanced",
      scenario: "sol_pullback",
    });

    expect(rally.summary.finalPortfolioValueMicroUsdc).toBeGreaterThan(
      sideways.summary.finalPortfolioValueMicroUsdc
    );
    expect(sideways.summary.finalPortfolioValueMicroUsdc).toBeGreaterThan(
      pullback.summary.finalPortfolioValueMicroUsdc
    );
    expect(pullback.summary.maxDrawdownBps).toBeGreaterThan(0);
  });

  it("accrues Kamino yield monotonically and conserves unique routed principal", () => {
    const sim = runTreasurySimulation({
      totalCapitalMicroUsdc: 30_000_000,
      regime: "balanced",
      scenario: "sideways",
      kaminoApyBps: 780,
      plannedAcePaidRequests: 6,
    });

    for (let i = 1; i < sim.series.length; i++) {
      expect(sim.series[i].kaminoYieldCumulativeMicroUsdc).toBeGreaterThanOrEqual(
        sim.series[i - 1].kaminoYieldCumulativeMicroUsdc
      );
    }

    // 18 USDC @ 7.80% APY for 18 days is ~0.069 USDC (~69,000 micro-USDC)
    expect(sim.summary.totalKaminoYieldMicroUsdc).toBeGreaterThan(60_000);
    expect(sim.summary.totalKaminoYieldMicroUsdc).toBeLessThan(80_000);

    // 10% routing reserve of 30 USDC = 3_000_000 micro-USDC fully routed once
    expect(sim.summary.totalUniqueRoutedMicroUsdc).toBe(3_000_000);
    expect(sim.summary.totalCompletedRoutes).toBe(6);
    expect(sim.summary.totalAcePaidRequests).toBe(6);
    expect(sim.summary.meetsBountyCapitalMinimum).toBe(true);
    expect(sim.summary.meetsMultiHopperMinimum).toBe(true);
    expect(sim.summary.meetsAcePaidMinimum).toBe(true);
  });

  it("explicitly labels Arena score as an internal proxy, NOT OOBE's XP formula", () => {
    const sim = runTreasurySimulation({});
    expect(sim.summary.arenaProxyDisclaimer.toLowerCase()).toContain("not oobe");
    expect(sim.summary.arenaProxyDisclaimer.toLowerCase()).toContain("proxy");
  });

  it("keeps drawdown lower in defensive regime than opportunistic during sol_pullback", () => {
    const def = runTreasurySimulation({
      totalCapitalMicroUsdc: 30_000_000,
      regime: "defensive",
      scenario: "sol_pullback",
    });
    const opp = runTreasurySimulation({
      totalCapitalMicroUsdc: 30_000_000,
      regime: "opportunistic",
      scenario: "sol_pullback",
    });

    expect(def.summary.maxDrawdownBps).toBeLessThan(opp.summary.maxDrawdownBps);
  });
});
