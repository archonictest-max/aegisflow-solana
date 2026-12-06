import {
  BPS_DENOMINATOR,
  type DagRouteEdge,
  type DagValidationIssue,
  type DagValidationResult,
  type DagVaultNode,
  type MicroUsdc,
} from "../types";

const BASE_FEE_LAMPORTS_PER_SIG = 5_000;
const PRIORITY_FEE_LAMPORTS_PER_SIG = 10_000;
const TOKEN_2022_WRAPPER_OVERHEAD_LAMPORTS = 25_000;
const DEFAULT_MIN_ROUTE_MICRO_USDC: MicroUsdc = 500_000;

interface DirectedEdgeRef {
  from: string;
  to: string;
  edgeId: string;
  isProposed: boolean;
}

/**
 * Canonicalizes a closed cycle path `[v0, v1, ..., vk, v0]` by rotating it so
 * the lexicographically smallest node comes first, preventing duplicate reports.
 */
function canonicalCycleKey(cyclePath: string[]): string {
  if (cyclePath.length <= 1) return cyclePath.join("->");
  const core = cyclePath.slice(0, -1);
  let minIdx = 0;
  for (let i = 1; i < core.length; i++) {
    if (core[i] < core[minIdx]) {
      minIdx = i;
    }
  }
  const rotated = [...core.slice(minIdx), ...core.slice(0, minIdx)];
  return rotated.join("->");
}

/**
 * Validates MultiHopper / MagicBlock routes as a strict Directed Acyclic Graph
 * (DAG) using 3-color DFS cycle extraction AND Kahn's topological sort.
 *
 * Anti-abuse guarantees:
 * - Rejects self-transfers (`A -> A`)
 * - Rejects 2-node and multi-node cycles (`A -> B -> A`, `A -> B -> C -> A`)
 * - Rejects historical edge reversals (`B -> A` when `A -> B` already settled)
 * - Counts multi-hop principal STRICTLY ONCE per route (`uniquePrincipalMicroUsdc`)
 * - Flags sub-dust transfers and unscreened TRM Labs routes
 */
export function validateDagRoutes(
  nodes: DagVaultNode[],
  proposedEdges: DagRouteEdge[],
  historicalEdges: DagRouteEdge[] = [],
  minRouteTransferMicroUsdc: MicroUsdc = DEFAULT_MIN_ROUTE_MICRO_USDC
): DagValidationResult {
  const issues: DagValidationIssue[] = [];
  const selfLoopEdgeIds: string[] = [];
  const reversedEdgeIds: string[] = [];
  const dustEdgeIds: string[] = [];
  const unscreenedEdgeIds: string[] = [];

  const knownNodeIds = new Set(nodes.map((n) => n.id));
  const checkUnknownNodes = knownNodeIds.size > 0;

  const historicalPairSet = new Set<string>();
  for (const h of historicalEdges) {
    if (h.from !== h.to) {
      historicalPairSet.add(`${h.from}=>${h.to}`);
    }
  }

  let uniquePrincipalMicroUsdc = 0;
  let naiveHopWeightedMicroUsdc = 0;
  let totalIntermediateHops = 0;
  let estimatedBaseFeeLamports = 0;
  let estimatedPriorityFeeLamports = 0;
  let estimatedToken2022OverheadLamports = 0;

  for (const edge of proposedEdges) {
    const validHops = Number.isInteger(edge.hops) && edge.hops >= 1;
    const effectiveHops = validHops ? edge.hops : 1;

    // Principal counts strictly ONCE per route regardless of intermediate hops.
    uniquePrincipalMicroUsdc += edge.amountMicroUsdc;
    naiveHopWeightedMicroUsdc += edge.amountMicroUsdc * effectiveHops;
    totalIntermediateHops += effectiveHops;

    const sigCount = edge.channel === "multihopper" ? effectiveHops : 1;
    estimatedBaseFeeLamports += sigCount * BASE_FEE_LAMPORTS_PER_SIG;
    estimatedPriorityFeeLamports += sigCount * PRIORITY_FEE_LAMPORTS_PER_SIG;
    if (edge.channel === "multihopper") {
      estimatedToken2022OverheadLamports +=
        TOKEN_2022_WRAPPER_OVERHEAD_LAMPORTS;
    }

    if (!validHops) {
      issues.push({
        code: "INVALID_HOP_COUNT",
        severity: "block",
        edgeId: edge.id,
        message: `Route "${edge.id}" has invalid hop count (${edge.hops}); must be an integer >= 1.`,
      });
    }

    if (checkUnknownNodes && !knownNodeIds.has(edge.from)) {
      issues.push({
        code: "UNKNOWN_NODE",
        severity: "block",
        edgeId: edge.id,
        message: `Route "${edge.id}" references unknown source vault "${edge.from}".`,
      });
    }

    if (checkUnknownNodes && !knownNodeIds.has(edge.to)) {
      issues.push({
        code: "UNKNOWN_NODE",
        severity: "block",
        edgeId: edge.id,
        message: `Route "${edge.id}" references unknown destination vault "${edge.to}".`,
      });
    }

    if (edge.from === edge.to) {
      selfLoopEdgeIds.push(edge.id);
      issues.push({
        code: "SELF_TRANSFER",
        severity: "block",
        edgeId: edge.id,
        cyclePath: [edge.from, edge.to],
        message: `Route "${edge.id}" is a prohibited self-transfer (${edge.from} -> ${edge.to}).`,
      });
    } else if (historicalPairSet.has(`${edge.to}=>${edge.from}`)) {
      reversedEdgeIds.push(edge.id);
      issues.push({
        code: "HISTORICAL_EDGE_REVERSAL",
        severity: "block",
        edgeId: edge.id,
        cyclePath: [edge.to, edge.from, edge.to],
        message: `Route "${edge.id}" (${edge.from} -> ${edge.to}) reverses a completed historical route (${edge.to} -> ${edge.from}) inside the challenge window.`,
      });
    }

    if (edge.amountMicroUsdc < minRouteTransferMicroUsdc) {
      dustEdgeIds.push(edge.id);
      issues.push({
        code: "BELOW_DUST_FLOOR",
        severity: "block",
        edgeId: edge.id,
        message: `Route "${edge.id}" amount (${edge.amountMicroUsdc} micro-USDC) is below the dust floor (${minRouteTransferMicroUsdc} micro-USDC).`,
      });
    }

    if (!edge.trmScreened) {
      unscreenedEdgeIds.push(edge.id);
      issues.push({
        code: "MISSING_TRM_SCREENING",
        severity: "warning",
        edgeId: edge.id,
        message: `Route "${edge.id}" (${edge.channel}) has not been marked TRM Labs screened.`,
      });
    }
  }

  // Collect all unique vertices deterministically
  const allNodeIdSet = new Set<string>(knownNodeIds);
  const directedEdges: DirectedEdgeRef[] = [];

  for (const h of historicalEdges) {
    allNodeIdSet.add(h.from);
    allNodeIdSet.add(h.to);
    if (h.from !== h.to) {
      directedEdges.push({
        from: h.from,
        to: h.to,
        edgeId: h.id,
        isProposed: false,
      });
    }
  }

  for (const p of proposedEdges) {
    allNodeIdSet.add(p.from);
    allNodeIdSet.add(p.to);
    if (p.from !== p.to) {
      directedEdges.push({
        from: p.from,
        to: p.to,
        edgeId: p.id,
        isProposed: true,
      });
    }
  }

  const allNodeIds = Array.from(allNodeIdSet).sort();

  // Build deterministic adjacency list & deduplicated edge matrix for Kahn's sort
  const adjacency = new Map<string, DirectedEdgeRef[]>();
  const uniqueAdj = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();

  for (const id of allNodeIds) {
    adjacency.set(id, []);
    uniqueAdj.set(id, new Set());
    inDegree.set(id, 0);
  }

  for (const edgeRef of directedEdges) {
    adjacency.get(edgeRef.from)?.push(edgeRef);
    const targets = uniqueAdj.get(edgeRef.from);
    if (targets && !targets.has(edgeRef.to)) {
      targets.add(edgeRef.to);
      inDegree.set(edgeRef.to, (inDegree.get(edgeRef.to) ?? 0) + 1);
    }
  }

  for (const list of adjacency.values()) {
    list.sort((a, b) =>
      a.to === b.to ? a.edgeId.localeCompare(b.edgeId) : a.to.localeCompare(b.to)
    );
  }

  // 3-color DFS (0 = unvisited, 1 = visiting/stack, 2 = completed)
  const color = new Map<string, 0 | 1 | 2>();
  for (const id of allNodeIds) color.set(id, 0);

  const stack: string[] = [];
  const stackEdgeRefs: DirectedEdgeRef[] = [];
  const seenCycles = new Set<string>();
  const cycles: string[][] = [];
  const cycleProposedEdgeIds: (string | undefined)[] = [];

  function dfs(nodeId: string): void {
    color.set(nodeId, 1);
    stack.push(nodeId);

    const neighbors = adjacency.get(nodeId) ?? [];
    for (const edgeRef of neighbors) {
      const nextColor = color.get(edgeRef.to) ?? 0;
      if (nextColor === 1) {
        const startIdx = stack.indexOf(edgeRef.to);
        if (startIdx !== -1) {
          const cyclePath = [...stack.slice(startIdx), edgeRef.to];
          const key = canonicalCycleKey(cyclePath);
          if (!seenCycles.has(key)) {
            seenCycles.add(key);
            cycles.push(cyclePath);
            // Prefer blaming a proposed edge participating in the cycle
            const cycleEdges = [...stackEdgeRefs.slice(startIdx), edgeRef];
            const proposedInCycle = [...cycleEdges]
              .reverse()
              .find((e) => e.isProposed);
            cycleProposedEdgeIds.push(proposedInCycle?.edgeId);
          }
        }
      } else if (nextColor === 0) {
        stackEdgeRefs.push(edgeRef);
        dfs(edgeRef.to);
        stackEdgeRefs.pop();
      }
    }

    stack.pop();
    color.set(nodeId, 2);
  }

  for (const id of allNodeIds) {
    if (color.get(id) === 0) {
      dfs(id);
    }
  }

  // Also run Kahn's topological sort (lexicographically deterministic)
  const ready: string[] = [];
  for (const id of allNodeIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      ready.push(id);
    }
  }

  const kahnOrder: string[] = [];
  while (ready.length > 0) {
    ready.sort();
    const current = ready.shift()!;
    kahnOrder.push(current);

    const targets = Array.from(uniqueAdj.get(current) ?? []).sort();
    for (const target of targets) {
      const nextDeg = (inDegree.get(target) ?? 0) - 1;
      inDegree.set(target, nextDeg);
      if (nextDeg === 0) {
        ready.push(target);
      }
    }
  }

  const hasSelfLoop = selfLoopEdgeIds.length > 0;
  const kahnFoundCycle = kahnOrder.length < allNodeIds.length;
  const isAcyclic = !hasSelfLoop && cycles.length === 0 && !kahnFoundCycle;

  for (let i = 0; i < cycles.length; i++) {
    const cyclePath = cycles[i];
    issues.push({
      code: "CYCLE_DETECTED",
      severity: "block",
      edgeId: cycleProposedEdgeIds[i],
      cyclePath,
      message: `Circular route loop detected: ${cyclePath.join(" -> ")}. Circular transfers violate MultiHopper anti-wash rules.`,
    });
  }

  const estimatedTotalFeeLamports =
    estimatedBaseFeeLamports +
    estimatedPriorityFeeLamports +
    estimatedToken2022OverheadLamports;

  const valid = issues.every((issue) => issue.severity !== "block");

  return {
    valid,
    isAcyclic,
    topologicalOrder: isAcyclic ? kahnOrder : [],
    cycles,
    reversedEdgeIds,
    selfLoopEdgeIds,
    dustEdgeIds,
    unscreenedEdgeIds,
    issues,
    uniquePrincipalMicroUsdc,
    naiveHopWeightedMicroUsdc,
    completedRouteCount: proposedEdges.length,
    totalIntermediateHops,
    estimatedBaseFeeLamports,
    estimatedPriorityFeeLamports,
    estimatedToken2022OverheadLamports,
    estimatedTotalFeeLamports,
  };
}

/**
 * Builds the default one-way, strictly non-circular MultiHopper + MagicBlock
 * split plan from `commander_vault` into terminal sinks.
 *
 * Exact conservation guarantee:
 *   `sum(edges.map(e => e.amountMicroUsdc)) === distributableMicroUsdc`
 */
export function buildDefaultSplitPlan(
  distributableMicroUsdc: MicroUsdc,
  includeMagicBlock = true
): DagRouteEdge[] {
  if (
    !Number.isSafeInteger(distributableMicroUsdc) ||
    distributableMicroUsdc < 0
  ) {
    throw new RangeError(
      `distributableMicroUsdc must be a non-negative safe integer, received ${distributableMicroUsdc}`
    );
  }

  if (distributableMicroUsdc === 0) {
    return [];
  }

  const spec = includeMagicBlock
    ? [
        {
          id: "route-kamino-yield",
          to: "kamino_yield_vault",
          bps: 5_000,
          hops: 2,
          channel: "multihopper" as const,
          purpose: "Core USDC yield allocation to Kamino vault sink",
        },
        {
          id: "route-cold-savings",
          to: "cold_savings_vault",
          bps: 2_500,
          hops: 3,
          channel: "multihopper" as const,
          purpose:
            "One-way principal preservation transfer to cold savings sink",
        },
        {
          id: "route-gas-reserve",
          to: "gas_reserve_vault",
          bps: 1_500,
          hops: 2,
          channel: "multihopper" as const,
          purpose: "Dedicated SOL gas reserve funding route",
        },
        {
          id: "route-magicblock-private",
          to: "magicblock_private_vault",
          bps: 1_000,
          hops: 1,
          channel: "magicblock_private" as const,
          purpose: "MagicBlock private SPL reserve sink allocation",
        },
      ]
    : [
        {
          id: "route-kamino-yield",
          to: "kamino_yield_vault",
          bps: 5_500,
          hops: 2,
          channel: "multihopper" as const,
          purpose: "Core USDC yield allocation to Kamino vault sink",
        },
        {
          id: "route-cold-savings",
          to: "cold_savings_vault",
          bps: 3_000,
          hops: 3,
          channel: "multihopper" as const,
          purpose:
            "One-way principal preservation transfer to cold savings sink",
        },
        {
          id: "route-gas-reserve",
          to: "gas_reserve_vault",
          bps: 1_500,
          hops: 2,
          channel: "multihopper" as const,
          purpose: "Dedicated SOL gas reserve funding route",
        },
      ];

  const totalBig = BigInt(distributableMicroUsdc);
  const denomBig = BigInt(BPS_DENOMINATOR);

  const amounts = spec.map((item) =>
    Number((totalBig * BigInt(item.bps)) / denomBig)
  );
  const floorSum = amounts.reduce((acc, v) => acc + v, 0);
  // Assign any rounding remainder deterministically to Kamino yield core (index 0)
  amounts[0] += distributableMicroUsdc - floorSum;

  return spec.map((item, idx) => ({
    id: item.id,
    from: "commander_vault",
    to: item.to,
    amountMicroUsdc: amounts[idx],
    hops: item.hops,
    channel: item.channel,
    purpose: item.purpose,
    trmScreened: true,
  }));
}
