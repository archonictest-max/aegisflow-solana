import { describe, expect, it } from "vitest";
import { computeAllocationPlan } from "../src/lib/engine/allocator";
import { toMicroUsdc } from "../src/lib/format";
import {
  AllocationPlanSchema,
  BPS_DENOMINATOR,
  type MarketRegime,
} from "../src/lib/types";

const REGIMES: MarketRegime[] = ["defensive", "balanced", "opportunistic"];
const TEST_CAPITALS_USDC = [
  0,
  0.000001,
  0.000003,
  0.000007,
  19.999999,
  20,
  20.01,
  27.33,
  30,
  33.333333,
  50,
  123.456789,
  500,
  99_999.999997,
];

describe("allocator.computeAllocationPlan — exact micro-USDC conservation", () => {
  it("strictly conserves totalCapitalMicroUsdc across every tested amount and regime", () => {
    for (const regime of REGIMES) {
      for (const usdc of TEST_CAPITALS_USDC) {
        const micro = toMicroUsdc(usdc);
        const plan = computeAllocationPlan(micro, regime);

        expect(AllocationPlanSchema.safeParse(plan).success).toBe(true);
        const sum = plan.slices.reduce((acc, s) => acc + s.amountMicroUsdc, 0);
        expect(sum).toBe(micro);
        expect(plan.allocatedMicroUsdc).toBe(micro);
        expect(plan.totalBps).toBe(BPS_DENOMINATOR);
        expect(plan.remainderAssignedTo).toBe("kamino_yield");
        expect(plan.remainderMicroUsdc).toBeGreaterThanOrEqual(0);
        expect(plan.remainderMicroUsdc).toBeLessThan(plan.slices.length);
      }
    }
  });

  it("assigns rounding remainder deterministically to Kamino USDC Yield Core", () => {
    // 1 micro-USDC splits 0/0/0/0 on floor -> remainder 1 goes to kamino_yield
    const plan = computeAllocationPlan(1, "balanced");
    const kamino = plan.slices.find((s) => s.id === "kamino_yield")!;
    expect(kamino.amountMicroUsdc).toBe(1);
    expect(plan.remainderMicroUsdc).toBe(1);

    // 7 micro-USDC in opportunistic (45% / 35% / 10% / 10%):
    // floor = [3, 2, 0, 0] -> sum 5, remainder 2 -> kamino = 5
    const plan7 = computeAllocationPlan(7, "opportunistic");
    expect(plan7.remainderMicroUsdc).toBe(2);
    expect(plan7.slices.find((s) => s.id === "kamino_yield")!.amountMicroUsdc).toBe(5);
    expect(plan7.slices.reduce((a, s) => a + s.amountMicroUsdc, 0)).toBe(7);
  });

  it("enforces exact default regime basis point weights", () => {
    const def = computeAllocationPlan(30_000_000, "defensive");
    expect(def.slices.map((s) => s.targetBps)).toEqual([7000, 1000, 1000, 1000]);

    const bal = computeAllocationPlan(30_000_000, "balanced");
    expect(bal.slices.map((s) => s.targetBps)).toEqual([6000, 2000, 1000, 1000]);
    expect(bal.slices.map((s) => s.amountMicroUsdc)).toEqual([
      18_000_000,
      6_000_000,
      3_000_000,
      3_000_000,
    ]);

    const opp = computeAllocationPlan(30_000_000, "opportunistic");
    expect(opp.slices.map((s) => s.targetBps)).toEqual([4500, 3500, 1000, 1000]);
  });

  it("supports partial and full customBps while rejecting invalid sums", () => {
    // Partial override without kamino_yield lets Kamino absorb delta
    const partial = computeAllocationPlan(27_330_000, "balanced", {
      spot_dca: 2_500,
    });
    expect(partial.slices.find((s) => s.id === "kamino_yield")!.targetBps).toBe(
      5_500
    );
    expect(partial.allocatedMicroUsdc).toBe(27_330_000);

    // Full override summing to 10_000
    const full = computeAllocationPlan(123_456_789, "balanced", {
      kamino_yield: 5_001,
      spot_dca: 2_499,
      sol_gas: 1_250,
      routing_reserve: 1_250,
    });
    expect(full.allocatedMicroUsdc).toBe(123_456_789);

    // Invalid explicit sum
    expect(() =>
      computeAllocationPlan(30_000_000, "balanced", {
        kamino_yield: 6_000,
        spot_dca: 3_000,
        sol_gas: 1_000,
        routing_reserve: 1_000,
      })
    ).toThrow(RangeError);

    // Non-Kamino overflow
    expect(() =>
      computeAllocationPlan(30_000_000, "balanced", {
        spot_dca: 9_000,
        sol_gas: 1_500,
      })
    ).toThrow(RangeError);
  });

  it("checks the 20 USDC minimum bounty boundary and rejects invalid capitals", () => {
    expect(computeAllocationPlan(19_999_999, "balanced").meetsBountyMinimum).toBe(
      false
    );
    expect(computeAllocationPlan(20_000_000, "balanced").meetsBountyMinimum).toBe(
      true
    );
    expect(() => computeAllocationPlan(-1, "balanced")).toThrow(RangeError);
    expect(() => computeAllocationPlan(30.5, "balanced")).toThrow(RangeError);
  });
});
