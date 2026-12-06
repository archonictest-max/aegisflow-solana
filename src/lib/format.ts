import {
  LAMPORTS_PER_SOL,
  MICRO_USDC_PER_USDC,
  type BasisPoints,
  type Lamports,
  type MicroUsdc,
  type SignedMicroUsdc,
} from "./types";

const MICRO_USDC_DECIMALS = 6;
const SOL_DECIMALS = 9;
const BPS_PERCENT_DECIMALS = 2;

function addThousandsSeparators(integerStr: string): string {
  return integerStr.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Formats an integer fixed-point value using exact BigInt half-away-from-zero
 * rounding so floating-point precision drift never affects UI or reports.
 */
function formatFixedInteger(
  rawValue: number,
  scaleDecimals: number,
  displayDecimals: number
): { negative: boolean; formatted: string; roundedIsZero: boolean } {
  if (!Number.isFinite(rawValue)) {
    return {
      negative: false,
      formatted: displayDecimals > 0 ? `0.${"0".repeat(displayDecimals)}` : "0",
      roundedIsZero: true,
    };
  }

  const safeDecimals = Math.max(0, Math.min(12, Math.trunc(displayDecimals)));
  const intValue = BigInt(Math.round(rawValue));
  const negative = intValue < 0n;
  const absInt = negative ? -intValue : intValue;

  let scaledAbs: bigint;
  if (safeDecimals === scaleDecimals) {
    scaledAbs = absInt;
  } else if (safeDecimals < scaleDecimals) {
    const diff = BigInt(scaleDecimals - safeDecimals);
    const divisor = 10n ** diff;
    const quotient = absInt / divisor;
    const remainder = absInt % divisor;
    scaledAbs = remainder * 2n >= divisor ? quotient + 1n : quotient;
  } else {
    const diff = BigInt(safeDecimals - scaleDecimals);
    scaledAbs = absInt * 10n ** diff;
  }

  const roundedIsZero = scaledAbs === 0n;

  if (safeDecimals === 0) {
    return {
      negative: negative && !roundedIsZero,
      formatted: addThousandsSeparators(scaledAbs.toString()),
      roundedIsZero,
    };
  }

  const displayDivisor = 10n ** BigInt(safeDecimals);
  const whole = scaledAbs / displayDivisor;
  const frac = (scaledAbs % displayDivisor)
    .toString()
    .padStart(safeDecimals, "0");

  return {
    negative: negative && !roundedIsZero,
    formatted: `${addThousandsSeparators(whole.toString())}.${frac}`,
    roundedIsZero,
  };
}

/**
 * Converts a USDC decimal number into a non-negative integer micro-USDC amount.
 */
export function toMicroUsdc(usdc: number): MicroUsdc {
  if (!Number.isFinite(usdc)) {
    throw new RangeError("USDC amount must be a finite number");
  }
  const rounded = Math.round(usdc * MICRO_USDC_PER_USDC);
  if (rounded <= 0) {
    return 0;
  }
  if (!Number.isSafeInteger(rounded)) {
    throw new RangeError("USDC amount exceeds safe integer micro-USDC range");
  }
  return rounded;
}

/**
 * Converts an integer micro-USDC amount into its numeric USDC value.
 */
export function fromMicroUsdc(micro: MicroUsdc): number {
  if (!Number.isFinite(micro)) {
    return 0;
  }
  return micro / MICRO_USDC_PER_USDC;
}

/**
 * Formats integer micro-USDC as e.g. `"30.00 USDC"`.
 */
export function formatUsdc(micro: MicroUsdc, decimals = 2): string {
  const { negative, formatted } = formatFixedInteger(
    micro,
    MICRO_USDC_DECIMALS,
    decimals
  );
  return `${negative ? "-" : ""}${formatted} USDC`;
}

/**
 * Formats integer micro-USDC as a USD currency string, e.g. `"$30.00"`.
 */
export function formatUsd(micro: MicroUsdc, decimals = 2): string {
  const { negative, formatted } = formatFixedInteger(
    micro,
    MICRO_USDC_DECIMALS,
    decimals
  );
  return `${negative ? "-" : ""}$${formatted}`;
}

/**
 * Formats signed integer micro-USDC with explicit sign, e.g. `"+1.25 USDC"`.
 */
export function formatSignedUsdc(
  micro: SignedMicroUsdc,
  decimals = 2
): string {
  const { negative, formatted, roundedIsZero } = formatFixedInteger(
    micro,
    MICRO_USDC_DECIMALS,
    decimals
  );
  if (roundedIsZero) {
    return `${formatted} USDC`;
  }
  const prefix = negative ? "-" : "+";
  return `${prefix}${formatted} USDC`;
}

/**
 * Formats Solana lamports as e.g. `"0.0250 SOL"`.
 */
export function formatSol(lamports: Lamports, decimals = 4): string {
  const { negative, formatted } = formatFixedInteger(
    lamports,
    SOL_DECIMALS,
    decimals
  );
  return `${negative ? "-" : ""}${formatted} SOL`;
}

/**
 * Converts a SOL decimal amount to lamports (helper preserved cleanly via constant).
 */
export function solToLamports(sol: number): Lamports {
  if (!Number.isFinite(sol)) {
    throw new RangeError("SOL amount must be a finite number");
  }
  const rounded = Math.round(sol * LAMPORTS_PER_SOL);
  return rounded <= 0 ? 0 : rounded;
}

/**
 * Formats integer basis points as a percentage string, e.g. `50 -> "0.50%"`.
 */
export function formatBps(bps: BasisPoints, decimals = 2): string {
  const { negative, formatted } = formatFixedInteger(
    bps,
    BPS_PERCENT_DECIMALS,
    decimals
  );
  return `${negative ? "-" : ""}${formatted}%`;
}

/**
 * Shortens a Solana address or signature for compact table display.
 */
export function shortenAddress(addr: string, head = 4, tail = 4): string {
  const trimmed = addr.trim();
  const safeHead = Math.max(0, Math.trunc(head));
  const safeTail = Math.max(0, Math.trunc(tail));
  if (trimmed.length <= safeHead + safeTail + 3) {
    return trimmed;
  }
  if (safeTail === 0) {
    return `${trimmed.slice(0, safeHead)}...`;
  }
  return `${trimmed.slice(0, safeHead)}...${trimmed.slice(-safeTail)}`;
}

/**
 * Computes a deterministic countdown breakdown to an ISO-8601 deadline.
 */
export function formatCountdown(
  deadlineIso: string,
  nowMs: number = Date.now()
): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
  label: string;
} {
  const targetMs = Date.parse(deadlineIso);
  if (Number.isNaN(targetMs) || !Number.isFinite(nowMs)) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
      label: "Expired",
    };
  }

  const remainingSeconds = Math.floor((targetMs - nowMs) / 1000);
  if (remainingSeconds <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
      label: "Expired",
    };
  }

  const days = Math.floor(remainingSeconds / 86_400);
  const hours = Math.floor((remainingSeconds % 86_400) / 3_600);
  const minutes = Math.floor((remainingSeconds % 3_600) / 60);
  const seconds = remainingSeconds % 60;

  const pad2 = (n: number) => n.toString().padStart(2, "0");
  const label = `${days}d ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;

  return {
    days,
    hours,
    minutes,
    seconds,
    expired: false,
    label,
  };
}
