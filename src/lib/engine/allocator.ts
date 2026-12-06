import {
  BPS_DENOMINATOR,
  MIN_BOUNTY_CAPITAL_MICRO_USDC,
  REGIME_ALLOCATION_BPS,
  type AllocationBucketId,
  type AllocationPlan,
  type AllocationRole,
  type AllocationSlice,
  type BasisPoints,
  type MarketRegime,
  type MicroUsdc,
  type ProtocolId,
} from "../types";

interface BucketMetadata {
  id: AllocationBucketId;
  label: string;
  protocol: ProtocolId;
  role: AllocationRole;
  color: string;
  description: string;
}

const BUCKET_METADATA: readonly BucketMetadata[] = [
  {
    id: "kamino_yield",
    label: "Kamino USDC Yield Core",
    protocol: "kamino",
    role: "core_yield",
    color: "#10B981",
    description:
      "Principal-preserving USDC lending core on Kamino; absorbs any integer rounding remainder.",
  },
  {
    id: "spot_dca",
    label: "Guarded Spot SOL DCA",
    protocol: "jupiter",
    role: "growth_dca",
    color: "#38BDF8",
    description:
      "Periodic one-way micro-DCA routed via Jupiter / Orca / Raydium / Meteora under strict slippage caps.",
  },
  {
    id: "sol_gas",
    label: "SOL Gas & Fee Buffer",
    protocol: "orca",
    role: "gas_buffer",
    color: "#F59E0B",
    description:
      "Dedicated SOL balance guaranteeing uninterrupted signing, priority fees, and rent safety.",
  },
  {
    id: "routing_reserve",
    label: "MultiHopper & Private Reserve",
    protocol: "multihopper",
    role: "routing_sink",
    color: "#06B6D4",
    description:
      "Capital earmarked for genuine one-way non-circular DAG splits via MultiHopper and MagicBlock.",
  },
] as const;

const REMAINDER_BUCKET: AllocationBucketId = "kamino_yield";

function resolveTargetBps(
  regime: MarketRegime,
  customBps?: Partial<Record<AllocationBucketId, BasisPoints>>
): Record<AllocationBucketId, BasisPoints> {
  const defaults = REGIME_ALLOCATION_BPS[regime];
  if (!customBps || Object.keys(customBps).length === 0) {
    return {
      kamino_yield: defaults.kamino_yield,
      spot_dca: defaults.spot_dca,
      sol_gas: defaults.sol_gas,
      routing_reserve: defaults.routing_reserve,
    };
  }

  for (const [key, value] of Object.entries(customBps)) {
    if (value === undefined) continue;
    if (!Number.isInteger(value) || value < 0 || value > BPS_DENOMINATOR) {
      throw new RangeError(
        `Invalid basis points for "${key}": must be an integer in [0, ${BPS_DENOMINATOR}], got ${value}`
      );
    }
  }

  const spotDca = customBps.spot_dca ?? defaults.spot_dca;
  const solGas = customBps.sol_gas ?? defaults.sol_gas;
  const routingReserve = customBps.routing_reserve ?? defaults.routing_reserve;

  let kaminoYield: number;
  if (customBps.kamino_yield !== undefined) {
    kaminoYield = customBps.kamino_yield;
  } else {
    const others = spotDca + solGas + routingReserve;
    if (others > BPS_DENOMINATOR) {
      throw new RangeError(
        `Custom non-Kamino allocation basis points (${others}) exceed ${BPS_DENOMINATOR}`
      );
    }
    kaminoYield = BPS_DENOMINATOR - others;
  }

  const total = kaminoYield + spotDca + solGas + routingReserve;
  if (total !== BPS_DENOMINATOR) {
    throw new RangeError(
      `Custom allocation basis points must sum to ${BPS_DENOMINATOR}, received ${total}`
    );
  }

  return {
    kamino_yield: kaminoYield,
    spot_dca: spotDca,
    sol_gas: solGas,
    routing_reserve: routingReserve,
  };
}

/**
 * Computes an exact integer micro-USDC capital allocation plan.
 *
 * Conservation invariant:
 *   `sum(plan.slices.map(s => s.amountMicroUsdc)) === totalCapitalMicroUsdc`
 * Any integer floor remainder (0..3 micro-USDC) is assigned deterministically
 * to the safest vault (`kamino_yield`).
 */
export function computeAllocationPlan(
  totalCapitalMicroUsdc: MicroUsdc,
  regime: MarketRegime,
  customBps?: Partial<Record<AllocationBucketId, BasisPoints>>
): AllocationPlan {
  if (
    !Number.isSafeInteger(totalCapitalMicroUsdc) ||
    totalCapitalMicroUsdc < 0
  ) {
    throw new RangeError(
      `totalCapitalMicroUsdc must be a non-negative safe integer, received ${totalCapitalMicroUsdc}`
    );
  }

  const targetMap = resolveTargetBps(regime, customBps);
  const totalBig = BigInt(totalCapitalMicroUsdc);
  const denomBig = BigInt(BPS_DENOMINATOR);

  const floorAmounts: Record<AllocationBucketId, MicroUsdc> = {
    kamino_yield: Number((totalBig * BigInt(targetMap.kamino_yield)) / denomBig),
    spot_dca: Number((totalBig * BigInt(targetMap.spot_dca)) / denomBig),
    sol_gas: Number((totalBig * BigInt(targetMap.sol_gas)) / denomBig),
    routing_reserve: Number(
      (totalBig * BigInt(targetMap.routing_reserve)) / denomBig
    ),
  };

  const floorSum =
    floorAmounts.kamino_yield +
    floorAmounts.spot_dca +
    floorAmounts.sol_gas +
    floorAmounts.routing_reserve;

  const remainderMicroUsdc = totalCapitalMicroUsdc - floorSum;
  floorAmounts[REMAINDER_BUCKET] += remainderMicroUsdc;

  const slices: AllocationSlice[] = BUCKET_METADATA.map((meta) => {
    const amountMicroUsdc = floorAmounts[meta.id];
    const actualBps =
      totalCapitalMicroUsdc === 0
        ? 0
        : Math.min(
            BPS_DENOMINATOR,
            Number(
              (BigInt(amountMicroUsdc) * denomBig + totalBig / 2n) / totalBig
            )
          );

    return {
      id: meta.id,
      label: meta.label,
      protocol: meta.protocol,
      targetBps: targetMap[meta.id],
      actualBps,
      amountMicroUsdc,
      role: meta.role,
      color: meta.color,
      description: meta.description,
    };
  });

  const allocatedMicroUsdc = slices.reduce(
    (sum, slice) => sum + slice.amountMicroUsdc,
    0
  );

  return {
    regime,
    totalCapitalMicroUsdc,
    allocatedMicroUsdc,
    remainderAssignedTo: REMAINDER_BUCKET,
    remainderMicroUsdc,
    totalBps: BPS_DENOMINATOR,
    meetsBountyMinimum: totalCapitalMicroUsdc >= MIN_BOUNTY_CAPITAL_MICRO_USDC,
    slices,
  };
}
