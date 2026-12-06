import { describe, expect, it } from "vitest";
import {
  buildDefaultSplitPlan,
  validateDagRoutes,
} from "../src/lib/engine/dag-router";
import {
  CIRCULAR_DEMO_EDGE,
  DEFAULT_DAG_EDGES,
  DEFAULT_DAG_NODES,
} from "../src/lib/presets";
import { DagValidationResultSchema, type DagRouteEdge } from "../src/lib/types";

function makeEdge(overrides: Partial<DagRouteEdge>): DagRouteEdge {
  return {
    id: overrides.id ?? "e1",
    from: overrides.from ?? "A",
    to: overrides.to ?? "B",
    amountMicroUsdc: overrides.amountMicroUsdc ?? 2_000_000,
    hops: overrides.hops ?? 2,
    channel: overrides.channel ?? "multihopper",
    purpose: overrides.purpose ?? "One-way test transfer",
    trmScreened: overrides.trmScreened ?? true,
  };
}

describe("dag-router.validateDagRoutes", () => {
  it("validates the default 4-sink split plan as strictly acyclic", () => {
    const res = validateDagRoutes(DEFAULT_DAG_NODES, DEFAULT_DAG_EDGES);
    expect(DagValidationResultSchema.safeParse(res).success).toBe(true);
    expect(res.valid).toBe(true);
    expect(res.isAcyclic).toBe(true);
    expect(res.cycles).toHaveLength(0);
    expect(res.topologicalOrder[0]).toBe("commander_vault");
    expect(res.topologicalOrder).toHaveLength(DEFAULT_DAG_NODES.length);
    expect(res.uniquePrincipalMicroUsdc).toBe(6_000_000);
    expect(res.naiveHopWeightedMicroUsdc).toBeGreaterThan(
      res.uniquePrincipalMicroUsdc
    );
    expect(res.estimatedTotalFeeLamports).toBe(
      res.estimatedBaseFeeLamports +
        res.estimatedPriorityFeeLamports +
        res.estimatedToken2022OverheadLamports
    );
  });

  it("rejects self-transfers (A -> A)", () => {
    const res = validateDagRoutes([], [makeEdge({ id: "self", from: "A", to: "A" })]);
    expect(res.valid).toBe(false);
    expect(res.isAcyclic).toBe(false);
    expect(res.selfLoopEdgeIds).toEqual(["self"]);
    expect(res.issues.some((i) => i.code === "SELF_TRANSFER")).toBe(true);
  });

  it("detects 2-node cycles including the toggleable CIRCULAR_DEMO_EDGE", () => {
    const res = validateDagRoutes(DEFAULT_DAG_NODES, [
      ...DEFAULT_DAG_EDGES,
      CIRCULAR_DEMO_EDGE,
    ]);
    expect(res.valid).toBe(false);
    expect(res.isAcyclic).toBe(false);
    expect(res.topologicalOrder).toEqual([]);
    expect(res.cycles.length).toBeGreaterThanOrEqual(1);
    const cycle = res.cycles[0];
    expect(cycle[0]).toBe(cycle[cycle.length - 1]);
    expect(cycle).toContain("commander_vault");
    expect(cycle).toContain("cold_savings_vault");
    expect(res.issues.some((i) => i.code === "CYCLE_DETECTED")).toBe(true);
  });

  it("detects 3-node cycles (A -> B -> C -> A) with exact cycle path", () => {
    const res = validateDagRoutes([], [
      makeEdge({ id: "e1", from: "A", to: "B" }),
      makeEdge({ id: "e2", from: "B", to: "C" }),
      makeEdge({ id: "e3", from: "C", to: "A" }),
    ]);
    expect(res.valid).toBe(false);
    expect(res.isAcyclic).toBe(false);
    expect(res.cycles).toHaveLength(1);
    expect(res.cycles[0]).toEqual(["A", "B", "C", "A"]);
  });

  it("rejects direct historical edge reversals (B -> A after A -> B)", () => {
    const historical = [makeEdge({ id: "h1", from: "commander", to: "savings" })];
    const proposed = [makeEdge({ id: "p1", from: "savings", to: "commander" })];

    const res = validateDagRoutes([], proposed, historical);
    expect(res.valid).toBe(false);
    expect(res.isAcyclic).toBe(false);
    expect(res.reversedEdgeIds).toEqual(["p1"]);
    expect(res.issues.some((i) => i.code === "HISTORICAL_EDGE_REVERSAL")).toBe(
      true
    );
  });

  it("rejects multi-hop historical cycles (C -> A after A -> B -> C)", () => {
    const historical = [
      makeEdge({ id: "h1", from: "A", to: "B" }),
      makeEdge({ id: "h2", from: "B", to: "C" }),
    ];
    const proposed = [makeEdge({ id: "p1", from: "C", to: "A" })];

    const res = validateDagRoutes([], proposed, historical);
    expect(res.valid).toBe(false);
    expect(res.isAcyclic).toBe(false);
    expect(res.cycles[0]).toEqual(["A", "B", "C", "A"]);
  });

  it("counts multi-hop principal STRICTLY ONCE per route (2 USDC x 3 hops = 2 USDC)", () => {
    const res = validateDagRoutes([], [
      makeEdge({
        id: "mh-3hop",
        from: "commander",
        to: "savings",
        amountMicroUsdc: 2_000_000,
        hops: 3,
      }),
    ]);
    expect(res.valid).toBe(true);
    expect(res.uniquePrincipalMicroUsdc).toBe(2_000_000);
    expect(res.naiveHopWeightedMicroUsdc).toBe(6_000_000);
    expect(res.completedRouteCount).toBe(1);
    expect(res.totalIntermediateHops).toBe(3);
  });

  it("rejects dust transfers and warns on missing TRM screening", () => {
    const res = validateDagRoutes(
      [],
      [
        makeEdge({
          id: "dust",
          from: "A",
          to: "B",
          amountMicroUsdc: 250_000,
          trmScreened: false,
        }),
      ],
      [],
      500_000
    );
    expect(res.valid).toBe(false);
    expect(res.dustEdgeIds).toEqual(["dust"]);
    expect(res.unscreenedEdgeIds).toEqual(["dust"]);
    expect(res.issues.some((i) => i.code === "BELOW_DUST_FLOOR")).toBe(true);
    expect(res.issues.some((i) => i.code === "MISSING_TRM_SCREENING")).toBe(
      true
    );
  });

  it("flags unknown node IDs when explicit node registry is supplied", () => {
    const res = validateDagRoutes(DEFAULT_DAG_NODES, [
      makeEdge({
        id: "unknown",
        from: "commander_vault",
        to: "mystery_vault",
      }),
    ]);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === "UNKNOWN_NODE")).toBe(true);
  });
});

describe("dag-router.buildDefaultSplitPlan", () => {
  it("conserves distributableMicroUsdc exactly with and without MagicBlock", () => {
    for (const amount of [0, 1, 7, 500_001, 2_733_333, 6_000_000, 12_345_679]) {
      const withMb = buildDefaultSplitPlan(amount, true);
      expect(withMb.reduce((s, e) => s + e.amountMicroUsdc, 0)).toBe(amount);
      expect(withMb.length).toBe(amount === 0 ? 0 : 4);

      const withoutMb = buildDefaultSplitPlan(amount, false);
      expect(withoutMb.reduce((s, e) => s + e.amountMicroUsdc, 0)).toBe(amount);
      expect(withoutMb.length).toBe(amount === 0 ? 0 : 3);
    }
  });
});
