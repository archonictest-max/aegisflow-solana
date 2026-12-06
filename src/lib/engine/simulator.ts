import {
  BPS_DENOMINATOR,
  LAMPORTS_PER_SOL,
  MICRO_USDC_PER_USDC,
  MIN_ACE_PAID_REQUESTS,
  MIN_BOUNTY_CAPITAL_MICRO_USDC,
  SimulationInputSchema,
  type SimulationDayPoint,
  type SimulationInputParams,
  type SimulationResult,
  type SimulationScenario,
} from "../types";
import { computeAllocationPlan } from "./allocator";

const BASE_TX_FEE_LAMPORTS = 5_000;
const MULTIHOPPER_WRAPPER_OVERHEAD_LAMPORTS = 25_000;
const MULTIHOPPER_AVG_HOPS = 2;

const ARENA_PROXY_DISCLAIMER =
  "Internal completeness proxy (0-100) reflecting consistency, protocol breadth, non-circular MultiHopper routes, and paid Ace briefings. This is NOT OOBE Protocol's proprietary Steve Arena XP formula.";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function addDaysUtcIsoDate(startIso: string, offsetDays: number): string {
  const baseMs = Date.parse(startIso);
  const d = new Date(baseMs + offsetDays * 86_400_000);
  const yyyy = d.getUTCFullYear().toString().padStart(4, "0");
  const mm = (d.getUTCMonth() + 1).toString().padStart(2, "0");
  const dd = d.getUTCDate().toString().padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Pure deterministic SOL/USD curve across the simulation horizon (zero Math.random).
 * Always starts exactly at `initialPrice` on day 1.
 */
function deterministicSolPrice(
  initialPrice: number,
  day: number,
  totalDays: number,
  scenario: SimulationScenario
): number {
  if (day <= 1 || totalDays <= 1) {
    return round2(initialPrice);
  }
  const t = (day - 1) / (totalDays - 1); // 0..1

  let multiplier = 1;
  switch (scenario) {
    case "sideways":
      multiplier =
        1 +
        0.022 * Math.sin(t * Math.PI * 4) +
        0.008 * Math.sin(t * Math.PI * 7);
      break;
    case "sol_rally":
      multiplier =
        1 +
        0.22 * Math.pow(t, 0.92) +
        0.025 * Math.sin(t * Math.PI * 5);
      break;
    case "sol_pullback":
      multiplier =
        1 -
        0.18 * Math.pow(t, 0.95) +
        0.022 * Math.sin(t * Math.PI * 4);
      break;
    case "volatile":
      multiplier =
        1 +
        0.13 * Math.sin(t * Math.PI * 5.5) -
        0.06 * Math.sin(t * Math.PI * 2.5) +
        0.02 * t;
      break;
  }

  return Math.max(1, round2(initialPrice * multiplier));
}

function microUsdcToLamports(microUsdc: number, solPriceUsd: number): number {
  if (microUsdc <= 0 || solPriceUsd <= 0) return 0;
  return Math.round(
    (microUsdc / MICRO_USDC_PER_USDC / solPriceUsd) * LAMPORTS_PER_SOL
  );
}

function lamportsToMicroUsdc(lamports: number, solPriceUsd: number): number {
  if (lamports <= 0 || solPriceUsd <= 0) return 0;
  return Math.round(
    (lamports / LAMPORTS_PER_SOL) * solPriceUsd * MICRO_USDC_PER_USDC
  );
}

function buildEvenDaySchedule(totalDays: number, count: number): Map<number, number> {
  const schedule = new Map<number, number>();
  if (count <= 0 || totalDays <= 0) return schedule;

  for (let k = 0; k < count; k++) {
    const day =
      count === 1
        ? 1
        : Math.min(
            totalDays,
            Math.max(1, Math.round(1 + (k * (totalDays - 1)) / (count - 1)))
          );
    schedule.set(day, (schedule.get(day) ?? 0) + 1);
  }
  return schedule;
}

/**
 * Pure deterministic 18-day (or custom horizon) treasury, yield, fee-drag,
 * MultiHopper DAG route, and Ace briefing simulator. Uses zero `Math.random()`.
 */
export function runTreasurySimulation(
  rawInput: SimulationInputParams = {}
): SimulationResult {
  const input = SimulationInputSchema.parse(rawInput);
  const allocation = computeAllocationPlan(
    input.totalCapitalMicroUsdc,
    input.regime
  );

  const sliceById = Object.fromEntries(
    allocation.slices.map((s) => [s.id, s.amountMicroUsdc])
  ) as Record<
    "kamino_yield" | "spot_dca" | "sol_gas" | "routing_reserve",
    number
  >;

  const kaminoPrincipalMicroUsdc = sliceById.kamino_yield;
  let dcaRemainingMicroUsdc = sliceById.spot_dca;
  let routingReserveRemainingMicroUsdc = sliceById.routing_reserve;
  let routedSinkBalanceMicroUsdc = 0;

  let gasReserveLamports = microUsdcToLamports(
    sliceById.sol_gas,
    input.initialSolPriceUsd
  );

  // Schedule deterministic DCA days & MultiHopper one-way split days
  const dcaDays: number[] = [];
  const routeDays: number[] = [];
  for (let day = 1; day <= input.days; day++) {
    if ((day - 1) % input.dcaFrequencyDays === 0) {
      dcaDays.push(day);
    }
    if ((day - 1) % input.routeFrequencyDays === 0) {
      routeDays.push(day);
    }
  }
  const dcaDaySet = new Set(dcaDays);
  const routeDaySet = new Set(routeDays);
  const aceSchedule = buildEvenDaySchedule(
    input.days,
    input.plannedAcePaidRequests
  );

  const totalDcaEvents = Math.max(1, dcaDays.length);
  const baseDcaTicket = Math.floor(dcaRemainingMicroUsdc / totalDcaEvents);

  const totalRouteEvents = Math.max(1, routeDays.length);
  const baseRouteTicket = Math.floor(
    routingReserveRemainingMicroUsdc / totalRouteEvents
  );

  let dcaExecuted = 0;
  let routesExecuted = 0;

  let kaminoYieldFractional = 0;
  let kaminoYieldCumulativeMicroUsdc = 0;
  let dcaSpentCumulativeMicroUsdc = 0;
  let dcaSolAcquiredLamports = 0;
  let cumulativeUniqueRoutedMicroUsdc = 0;
  let completedRoutesCumulative = 0;
  let acePaidRequestsCumulative = 0;

  let swapFeesCumulativeMicroUsdc = 0;
  let gasFeesCumulativeLamports = 0;
  let gasFeesCumulativeMicroUsdc = 0;

  let peakPortfolioValueMicroUsdc = input.totalCapitalMicroUsdc;
  let maxDrawdownBps = 0;

  const series: SimulationDayPoint[] = [];

  for (let day = 1; day <= input.days; day++) {
    const dateIso = addDaysUtcIsoDate(input.startDateIso, day - 1);
    const solPriceUsd = deterministicSolPrice(
      input.initialSolPriceUsd,
      day,
      input.days,
      input.scenario
    );
    const events: string[] = [];

    // Helper to deduct SOL gas fee safely without dropping below 0 lamports
    const chargeGasLamports = (feeLamports: number): void => {
      const actual = Math.min(gasReserveLamports, feeLamports);
      gasReserveLamports -= actual;
      gasFeesCumulativeLamports += actual;
      gasFeesCumulativeMicroUsdc += lamportsToMicroUsdc(actual, solPriceUsd);
    };

    // Day 1: Initial Kamino yield deposit tx gas
    if (day === 1 && kaminoPrincipalMicroUsdc > 0) {
      chargeGasLamports(
        BASE_TX_FEE_LAMPORTS + input.solPriorityFeeLamportsPerTx
      );
      events.push(
        `Deployed ${(kaminoPrincipalMicroUsdc / MICRO_USDC_PER_USDC).toFixed(2)} USDC into Kamino yield core`
      );
    }

    // Daily Kamino yield accrual (compounded on principal + accrued yield with exact fractional carry)
    const earningBase =
      kaminoPrincipalMicroUsdc + kaminoYieldCumulativeMicroUsdc;
    const exactDailyYield =
      (earningBase * input.kaminoApyBps) / (BPS_DENOMINATOR * 365);
    kaminoYieldFractional += exactDailyYield;
    const kaminoYieldDailyMicroUsdc = Math.floor(kaminoYieldFractional);
    kaminoYieldFractional -= kaminoYieldDailyMicroUsdc;
    kaminoYieldCumulativeMicroUsdc += kaminoYieldDailyMicroUsdc;

    // Guarded one-way SOL micro-DCA
    if (dcaDaySet.has(day) && dcaRemainingMicroUsdc > 0) {
      dcaExecuted += 1;
      const isLastDca = dcaExecuted === dcaDays.length;
      const ticketMicro = isLastDca
        ? dcaRemainingMicroUsdc
        : Math.min(dcaRemainingMicroUsdc, Math.max(1, baseDcaTicket));

      const swapFeeMicro = Math.round(
        (ticketMicro * input.swapFeeBps) / BPS_DENOMINATOR
      );
      const netSwapMicro = Math.max(0, ticketMicro - swapFeeMicro);
      const acquiredLamports = microUsdcToLamports(netSwapMicro, solPriceUsd);

      dcaRemainingMicroUsdc -= ticketMicro;
      dcaSpentCumulativeMicroUsdc += ticketMicro;
      swapFeesCumulativeMicroUsdc += swapFeeMicro;
      dcaSolAcquiredLamports += acquiredLamports;

      chargeGasLamports(
        BASE_TX_FEE_LAMPORTS + input.solPriorityFeeLamportsPerTx
      );
      events.push(
        `Guarded SOL DCA swap: ${(ticketMicro / MICRO_USDC_PER_USDC).toFixed(2)} USDC @ $${solPriceUsd.toFixed(2)}`
      );
    }

    // One-way non-circular MultiHopper DAG transfer (principal counted strictly ONCE)
    if (routeDaySet.has(day) && routingReserveRemainingMicroUsdc > 0) {
      routesExecuted += 1;
      const isLastRoute = routesExecuted === routeDays.length;
      const routeMicro = isLastRoute
        ? routingReserveRemainingMicroUsdc
        : Math.min(
            routingReserveRemainingMicroUsdc,
            Math.max(1, baseRouteTicket)
          );

      routingReserveRemainingMicroUsdc -= routeMicro;
      routedSinkBalanceMicroUsdc += routeMicro;
      cumulativeUniqueRoutedMicroUsdc += routeMicro;
      completedRoutesCumulative += 1;

      const routeGas =
        MULTIHOPPER_AVG_HOPS *
          (BASE_TX_FEE_LAMPORTS + input.solPriorityFeeLamportsPerTx) +
        MULTIHOPPER_WRAPPER_OVERHEAD_LAMPORTS;
      chargeGasLamports(routeGas);
      events.push(
        `MultiHopper non-circular DAG split #${completedRoutesCumulative}: ${(routeMicro / MICRO_USDC_PER_USDC).toFixed(2)} USDC (counted once)`
      );
    }

    // Scheduled distinct Ace Data Cloud paid briefing request(s)
    const aceToday = aceSchedule.get(day) ?? 0;
    if (aceToday > 0) {
      acePaidRequestsCumulative += aceToday;
      events.push(
        `Executed ${aceToday} distinct paid Ace Data Cloud MCP briefing request${aceToday === 1 ? "" : "s"}`
      );
    }

    const dcaSolValueMicroUsdc = lamportsToMicroUsdc(
      dcaSolAcquiredLamports,
      solPriceUsd
    );
    const gasReserveValueMicroUsdc = lamportsToMicroUsdc(
      gasReserveLamports,
      solPriceUsd
    );
    const totalFeeDragMicroUsdc =
      swapFeesCumulativeMicroUsdc + gasFeesCumulativeMicroUsdc;

    const netPortfolioValueMicroUsdc =
      kaminoPrincipalMicroUsdc +
      kaminoYieldCumulativeMicroUsdc +
      dcaRemainingMicroUsdc +
      dcaSolValueMicroUsdc +
      gasReserveValueMicroUsdc +
      routingReserveRemainingMicroUsdc +
      routedSinkBalanceMicroUsdc;

    const netPnlMicroUsdc =
      netPortfolioValueMicroUsdc - input.totalCapitalMicroUsdc;

    if (netPortfolioValueMicroUsdc > peakPortfolioValueMicroUsdc) {
      peakPortfolioValueMicroUsdc = netPortfolioValueMicroUsdc;
    }

    const drawdownFromPeakBps =
      peakPortfolioValueMicroUsdc > 0 &&
      netPortfolioValueMicroUsdc < peakPortfolioValueMicroUsdc
        ? Math.min(
            BPS_DENOMINATOR,
            Math.round(
              ((peakPortfolioValueMicroUsdc - netPortfolioValueMicroUsdc) *
                BPS_DENOMINATOR) /
                peakPortfolioValueMicroUsdc
            )
          )
        : 0;

    if (drawdownFromPeakBps > maxDrawdownBps) {
      maxDrawdownBps = drawdownFromPeakBps;
    }

    // Internal completeness proxy score (0..100) — NOT OOBE's proprietary XP formula
    const capitalScore =
      input.totalCapitalMicroUsdc >= MIN_BOUNTY_CAPITAL_MICRO_USDC ? 15 : 5;
    const yieldScore = kaminoPrincipalMicroUsdc > 0 ? 15 : 0;
    const consistencyScore = Math.round((day / input.days) * 25);
    const routeScore = Math.min(
      25,
      Math.round((completedRoutesCumulative / Math.max(1, routeDays.length)) * 25)
    );
    const aceScore = Math.min(
      20,
      Math.round((acePaidRequestsCumulative / MIN_ACE_PAID_REQUESTS) * 20)
    );
    const arenaActivityProxyScore = Math.max(
      0,
      Math.min(
        100,
        capitalScore + yieldScore + consistencyScore + routeScore + aceScore
      )
    );

    series.push({
      day,
      dateIso,
      solPriceUsd,
      kaminoPrincipalMicroUsdc,
      kaminoYieldDailyMicroUsdc,
      kaminoYieldCumulativeMicroUsdc,
      dcaSpentCumulativeMicroUsdc,
      dcaSolAcquiredLamports,
      dcaSolValueMicroUsdc,
      gasReserveLamports,
      gasReserveValueMicroUsdc,
      routingReserveRemainingMicroUsdc,
      routedSinkBalanceMicroUsdc,
      cumulativeUniqueRoutedMicroUsdc,
      completedRoutesCumulative,
      acePaidRequestsCumulative,
      swapFeesCumulativeMicroUsdc,
      gasFeesCumulativeLamports,
      gasFeesCumulativeMicroUsdc,
      totalFeeDragMicroUsdc,
      netPortfolioValueMicroUsdc,
      netPnlMicroUsdc,
      drawdownFromPeakBps,
      arenaActivityProxyScore,
      events,
    });
  }

  const finalPoint = series[series.length - 1];
  const finalNetPnlBps =
    input.totalCapitalMicroUsdc > 0
      ? Math.round(
          (finalPoint.netPnlMicroUsdc * BPS_DENOMINATOR) /
            input.totalCapitalMicroUsdc
        )
      : 0;
  const feeDragBps =
    input.totalCapitalMicroUsdc > 0
      ? Math.min(
          BPS_DENOMINATOR,
          Math.round(
            (finalPoint.totalFeeDragMicroUsdc * BPS_DENOMINATOR) /
              input.totalCapitalMicroUsdc
          )
        )
      : 0;

  const deterministicSeed = [
    "aegis-sim-v1",
    input.scenario,
    input.regime,
    input.totalCapitalMicroUsdc,
    input.days,
    input.startDateIso.slice(0, 10),
    input.initialSolPriceUsd,
    input.kaminoApyBps,
    input.swapFeeBps,
    input.dcaFrequencyDays,
    input.routeFrequencyDays,
    input.plannedAcePaidRequests,
  ].join(":");

  return {
    input,
    allocation,
    series,
    summary: {
      initialCapitalMicroUsdc: input.totalCapitalMicroUsdc,
      finalPortfolioValueMicroUsdc: finalPoint.netPortfolioValueMicroUsdc,
      netPnlMicroUsdc: finalPoint.netPnlMicroUsdc,
      netPnlBps: finalNetPnlBps,
      totalKaminoYieldMicroUsdc: finalPoint.kaminoYieldCumulativeMicroUsdc,
      totalDcaSolLamports: finalPoint.dcaSolAcquiredLamports,
      finalSolPriceUsd: finalPoint.solPriceUsd,
      totalSwapFeesMicroUsdc: finalPoint.swapFeesCumulativeMicroUsdc,
      totalGasFeesLamports: finalPoint.gasFeesCumulativeLamports,
      totalGasFeesMicroUsdc: finalPoint.gasFeesCumulativeMicroUsdc,
      totalFeeDragMicroUsdc: finalPoint.totalFeeDragMicroUsdc,
      feeDragBps,
      totalUniqueRoutedMicroUsdc: finalPoint.cumulativeUniqueRoutedMicroUsdc,
      totalCompletedRoutes: finalPoint.completedRoutesCumulative,
      totalAcePaidRequests: finalPoint.acePaidRequestsCumulative,
      estimatedAceCreditsUsdMicro:
        finalPoint.acePaidRequestsCumulative * input.aceCostPerRequestMicroUsdc,
      maxDrawdownBps,
      peakPortfolioValueMicroUsdc,
      finalArenaActivityProxyScore: finalPoint.arenaActivityProxyScore,
      arenaProxyDisclaimer: ARENA_PROXY_DISCLAIMER,
      meetsBountyCapitalMinimum:
        input.totalCapitalMicroUsdc >= MIN_BOUNTY_CAPITAL_MICRO_USDC,
      meetsAcePaidMinimum:
        finalPoint.acePaidRequestsCumulative >= MIN_ACE_PAID_REQUESTS,
      meetsMultiHopperMinimum: finalPoint.completedRoutesCumulative >= 1,
    },
    deterministicSeed,
  };
}
