import {
  type AceRequestReceipt,
  type ComplianceAuditReport,
  type ComplianceFinding,
  type ComplianceStatus,
  type DagRouteEdge,
  type SwapRecord,
} from "../types";
import { validateDagRoutes } from "./dag-router";

const DEFAULT_REVERSE_SWAP_COOLDOWN_MINUTES = 720; // 12 hours
const PING_PONG_WINDOW_MS = 60 * 60 * 1000; // 60 minutes
const BURST_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const BURST_SWAP_THRESHOLD = 5;

function normalizePrompt(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalPairKey(mintA: string, mintB: string): string {
  return mintA < mintB ? `${mintA}::${mintB}` : `${mintB}::${mintA}`;
}

function amountsNearlyEqual(a: number, b: number): boolean {
  if (a === b) return true;
  const maxVal = Math.max(a, b);
  if (maxVal === 0) return true;
  return Math.abs(a - b) / maxVal <= 0.02;
}

export interface AuditComplianceParams {
  swaps?: SwapRecord[];
  routes?: DagRouteEdge[];
  historicalRoutes?: DagRouteEdge[];
  aceReceipts?: AceRequestReceipt[];
  reverseSwapCooldownMinutes?: number;
  auditedAtIso?: string;
}

/**
 * Deterministic anti-wash, non-circularity, and anti-spam compliance auditor
 * covering DEX swaps, MultiHopper DAG routes, and Ace Data Cloud MCP receipts.
 */
export function auditCompliance(
  params: AuditComplianceParams
): ComplianceAuditReport {
  const swaps = params.swaps ?? [];
  const routes = params.routes ?? [];
  const historicalRoutes = params.historicalRoutes ?? [];
  const aceReceipts = params.aceReceipts ?? [];
  const cooldownMinutes =
    params.reverseSwapCooldownMinutes ?? DEFAULT_REVERSE_SWAP_COOLDOWN_MINUTES;
  const cooldownMs = cooldownMinutes * 60 * 1000;

  const findings: ComplianceFinding[] = [];
  let penalty = 0;

  // --------------------------------------------------------------------------
  // 1. Swap history checks (reverse swaps, ping-pong micro-loops, bursts)
  // --------------------------------------------------------------------------
  const sortedSwaps = [...swaps]
    .map((swap) => ({
      swap,
      ts: Date.parse(swap.timestampIso),
    }))
    .sort((a, b) => a.ts - b.ts || a.swap.id.localeCompare(b.swap.id));

  const flaggedReversePairs = new Set<string>();
  for (let i = 0; i < sortedSwaps.length; i++) {
    const first = sortedSwaps[i];
    for (let j = i + 1; j < sortedSwaps.length; j++) {
      const second = sortedSwaps[j];
      const deltaMs = second.ts - first.ts;
      if (deltaMs > cooldownMs) break;

      const isReverse =
        first.swap.inputMint === second.swap.outputMint &&
        first.swap.outputMint === second.swap.inputMint;

      if (!isReverse) continue;

      const hasDocumentedRegimeShift =
        second.swap.regimeChanged === true ||
        (first.swap.regimeAtExecution !== undefined &&
          second.swap.regimeAtExecution !== undefined &&
          first.swap.regimeAtExecution !== second.swap.regimeAtExecution);

      if (hasDocumentedRegimeShift) continue;

      const pairId = `${first.swap.id}:${second.swap.id}`;
      if (flaggedReversePairs.has(pairId)) continue;
      flaggedReversePairs.add(pairId);

      const deltaMin = Math.round(deltaMs / 60_000);
      findings.push({
        code: "IMMEDIATE_REVERSE_SWAP",
        severity: "violation",
        title: "Immediate reverse swap inside cooldown window",
        description: `Swap "${second.swap.id}" (${second.swap.inputMint} -> ${second.swap.outputMint}) reversed "${first.swap.id}" after ${deltaMin} min without a documented regime change (cooldown: ${cooldownMinutes} min).`,
        relatedIds: [first.swap.id, second.swap.id],
        recommendation: `Enforce a minimum ${cooldownMinutes}-minute reverse-swap cooldown unless an Ace intel signal triggers a documented regime transition.`,
      });
      penalty += 30;
    }
  }

  // Ping-pong identical rapid micro-loops (>= 3 same-pair swaps of nearly equal size within 60 min)
  const swapsByPair = new Map<string, typeof sortedSwaps>();
  for (const item of sortedSwaps) {
    const key = canonicalPairKey(item.swap.inputMint, item.swap.outputMint);
    const list = swapsByPair.get(key) ?? [];
    list.push(item);
    swapsByPair.set(key, list);
  }

  for (const [pairKey, group] of swapsByPair.entries()) {
    let reportedForPair = false;
    for (let i = 0; i < group.length && !reportedForPair; i++) {
      const anchor = group[i];
      const cluster = [anchor];
      for (let j = i + 1; j < group.length; j++) {
        if (group[j].ts - anchor.ts > PING_PONG_WINDOW_MS) break;
        if (
          amountsNearlyEqual(
            anchor.swap.amountInMicroUsdc,
            group[j].swap.amountInMicroUsdc
          )
        ) {
          cluster.push(group[j]);
        }
      }
      if (cluster.length >= 3) {
        findings.push({
          code: "PING_PONG_MICRO_LOOP",
          severity: "violation",
          title: "Rapid identical-amount micro-swap loop detected",
          description: `Detected ${cluster.length} swaps on pair ${pairKey} with nearly identical amounts (~${anchor.swap.amountInMicroUsdc} micro-USDC) inside 60 minutes.`,
          relatedIds: cluster.map((c) => c.swap.id),
          recommendation:
            "Space genuine DCA swaps by 24-48 hours and avoid repeating identical back-and-forth ticket sizes.",
        });
        penalty += 25;
        reportedForPair = true;
      }
    }
  }

  // Rolling 10-minute burst anomaly (> 5 swaps)
  if (sortedSwaps.length > BURST_SWAP_THRESHOLD) {
    for (let i = 0; i < sortedSwaps.length; i++) {
      let j = i;
      while (
        j < sortedSwaps.length &&
        sortedSwaps[j].ts - sortedSwaps[i].ts <= BURST_WINDOW_MS
      ) {
        j++;
      }
      const windowSlice = sortedSwaps.slice(i, j);
      if (windowSlice.length > BURST_SWAP_THRESHOLD) {
        findings.push({
          code: "BURST_ACTIVITY_ANOMALY",
          severity: "warning",
          title: "High-frequency swap burst detected",
          description: `${windowSlice.length} swaps executed within a 10-minute window, which can resemble artificial XP/volume farming.`,
          relatedIds: windowSlice.map((w) => w.swap.id),
          recommendation:
            "Spread autonomous activity across the 18-day challenge window rather than batching rapid bursts.",
        });
        penalty += 12;
        break;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. MultiHopper / DAG route non-circularity checks
  // --------------------------------------------------------------------------
  if (routes.length > 0 || historicalRoutes.length > 0) {
    const dag = validateDagRoutes([], routes, historicalRoutes, 0);

    for (const selfId of dag.selfLoopEdgeIds) {
      findings.push({
        code: "SELF_TRANSFER",
        severity: "violation",
        title: "Self-transfer detected in route plan",
        description: `Route "${selfId}" sends capital from a vault back to itself.`,
        relatedIds: [selfId],
        recommendation:
          "Remove self-transfers; every MultiHopper route must terminate in a distinct sink vault.",
      });
      penalty += 30;
    }

    for (const revId of dag.reversedEdgeIds) {
      findings.push({
        code: "HISTORICAL_REVERSAL",
        severity: "violation",
        title: "Historical route reversal detected",
        description: `Proposed route "${revId}" reverses a previously settled direction during the challenge window.`,
        relatedIds: [revId],
        recommendation:
          "Maintain strictly one-way sink semantics throughout the entire Dec 6 - Dec 24 challenge window.",
      });
      penalty += 35;
    }

    for (const cycle of dag.cycles) {
      findings.push({
        code: "CIRCULAR_TRANSFER_RING",
        severity: "violation",
        title: "Circular transfer ring detected",
        description: `Transfer graph forms a prohibited cycle: ${cycle.join(" -> ")}.`,
        relatedIds: cycle,
        recommendation:
          "Break the cycle by removing any edge returning from a terminal sink toward an upstream vault.",
      });
      penalty += 40;
    }
  }

  // --------------------------------------------------------------------------
  // 3. Ace Data Cloud anti-spam & paid-credit checks
  // --------------------------------------------------------------------------
  if (aceReceipts.length > 0) {
    const promptGroups = new Map<string, AceRequestReceipt[]>();
    for (const receipt of aceReceipts) {
      if (receipt.status === "failed" || receipt.status === "dry_run") continue;
      const key = normalizePrompt(receipt.promptSummary);
      if (!key) continue;
      const list = promptGroups.get(key) ?? [];
      list.push(receipt);
      promptGroups.set(key, list);
    }

    for (const [, group] of promptGroups.entries()) {
      if (group.length > 1) {
        const isSevere = group.length >= 3;
        findings.push({
          code: "DUPLICATE_ACE_PROMPT",
          severity: isSevere ? "violation" : "warning",
          title: "Duplicate / repetitive Ace Data Cloud prompt",
          description: `${group.length} Ace Data Cloud requests share the same normalized prompt ("${group[0].promptSummary.slice(0, 80)}"). Repetitive paid requests are excluded by bounty rules.`,
          relatedIds: group.map((r) => r.id),
          recommendation:
            "Replace duplicated requests with genuinely distinct research, image, audio, or video briefing tasks.",
        });
        penalty += isSevere ? 25 : 15;
      }
    }

    const successfulReceipts = aceReceipts.filter(
      (r) => r.status === "success"
    );
    const paidSuccessCount = successfulReceipts.filter(
      (r) => r.fundingSource === "paid_credits"
    ).length;

    if (successfulReceipts.length > 0 && paidSuccessCount === 0) {
      findings.push({
        code: "TRIAL_CREDITS_ONLY",
        severity: "warning",
        title: "Only free-trial Ace Data Cloud credits detected",
        description: `All ${successfulReceipts.length} successful Ace request(s) used free trial credits, which do not qualify for the Ace Data Cloud track.`,
        relatedIds: successfulReceipts.map((r) => r.id),
        recommendation:
          "Purchase Ace credits at platform.acedata.cloud and run >= 5 distinct paid service requests.",
      });
      penalty += 10;
    }
  }

  // --------------------------------------------------------------------------
  // 4. Final deterministic status & score
  // --------------------------------------------------------------------------
  const hasViolation = findings.some((f) => f.severity === "violation");
  const hasWarning = findings.some((f) => f.severity === "warning");

  const status: ComplianceStatus = hasViolation
    ? "violation"
    : hasWarning
      ? "warning"
      : "clean";

  let score = Math.max(0, Math.min(100, 100 - penalty));
  if (hasViolation && score > 69) {
    score = 69;
  }

  const auditedAtIso = params.auditedAtIso ?? new Date().toISOString();
  const summary =
    status === "clean"
      ? `CLEAN (100/100) — Audited ${swaps.length} swaps, ${routes.length} proposed routes (${historicalRoutes.length} historical), and ${aceReceipts.length} Ace receipts with zero anti-wash or circularity issues.`
      : status === "warning"
        ? `WARNING (${score}/100) — ${findings.length} advisory finding${findings.length === 1 ? "" : "s"} across audited treasury activity.`
        : `VIOLATION (${score}/100) — ${findings.filter((f) => f.severity === "violation").length} blocking compliance violation(s) detected. Resolve before submitting on-chain.`;

  return {
    status,
    score,
    checkedSwaps: swaps.length,
    checkedRoutes: routes.length + historicalRoutes.length,
    checkedAceReceipts: aceReceipts.length,
    findings,
    auditedAtIso,
    summary,
  };
}
