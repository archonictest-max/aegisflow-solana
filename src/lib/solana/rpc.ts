import {
  BASE58_PUBKEY_REGEX,
  BASE58_SIGNATURE_REGEX,
  DEFAULT_SOLANA_RPC_URL,
} from "../types";

const DEFAULT_RPC_TIMEOUT_MS = 8_000;

function isPrivateOrReservedIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8 "this network"
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function parseIpv4Literal(host: string): [number, number, number, number] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return null;
  const nums = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
  ];
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isBlockedIpv6Literal(host: string): boolean {
  const normalized = host.toLowerCase();
  if (normalized === "::" || normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") {
    return true;
  }

  // Unique local addresses (fc00::/7 -> fc.. / fd..)
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return true;
  }

  // Link-local (fe80::/10 -> fe80..febf)
  if (/^fe[89ab][0-9a-f]:/.test(normalized)) {
    return true;
  }

  // IPv4-mapped IPv6 in dotted form: ::ffff:127.0.0.1
  const mappedDotted = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(
    normalized
  );
  if (mappedDotted) {
    const octets = parseIpv4Literal(mappedDotted[1]);
    if (!octets || isPrivateOrReservedIpv4(octets)) {
      return true;
    }
  }

  // IPv4-mapped IPv6 in normalized hex form (WHATWG URL produces e.g. ::ffff:7f00:1)
  const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(normalized);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    const octets: [number, number, number, number] = [
      (hi >> 8) & 0xff,
      hi & 0xff,
      (lo >> 8) & 0xff,
      lo & 0xff,
    ];
    if (isPrivateOrReservedIpv4(octets)) {
      return true;
    }
  }

  // Zero-prefixed unspecified/loopback variants
  if (/^(0{1,4}:){7}0{0,3}[01]$/.test(normalized)) {
    return true;
  }

  return false;
}

/**
 * Validates and resolves the Solana RPC endpoint from server configuration.
 * Strictly enforces `https:` and blocks loopback, RFC1918 private networks,
 * link-local metadata endpoints, `.local`/`.internal` domains, and credentials
 * to prevent SSRF.
 */
export function resolveSafeRpcUrl(envUrl?: string): string {
  const trimmed = envUrl?.trim();
  if (!trimmed) {
    return DEFAULT_SOLANA_RPC_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid SOLANA_RPC_URL: must be a well-formed HTTPS URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error(
      `Unsafe SOLANA_RPC_URL protocol "${parsed.protocol}": only https: is allowed.`
    );
  }

  if (parsed.username || parsed.password) {
    throw new Error(
      "Unsafe SOLANA_RPC_URL: embedded URL credentials are prohibited."
    );
  }

  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.replace(/^\[|\]$/g, "").replace(/\.+$/, "");

  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    host === "metadata"
  ) {
    throw new Error(
      `Blocked SOLANA_RPC_URL host "${host}": local and internal hosts are prohibited.`
    );
  }

  // Raw IPv4 literal check (WHATWG URL also normalizes decimal/octal/hex IPv4 to dotted quad)
  const ipv4 = parseIpv4Literal(host);
  if (ipv4 && isPrivateOrReservedIpv4(ipv4)) {
    throw new Error(
      `Blocked SOLANA_RPC_URL IPv4 address "${host}": private, loopback, or reserved networks are prohibited.`
    );
  }

  // IPv6 literal check
  if (host.includes(":") && isBlockedIpv6Literal(host)) {
    throw new Error(
      `Blocked SOLANA_RPC_URL IPv6 address "${host}": private, loopback, or link-local addresses are prohibited.`
    );
  }

  const pathPart = parsed.pathname === "/" ? "" : parsed.pathname;
  return `${parsed.origin}${pathPart}${parsed.search}`;
}

/**
 * Returns only the public hostname for UI labels so RPC API keys carried in
 * query strings or URL paths are never exposed in responses or Markdown exports.
 */
export function redactRpcEndpointLabel(rpcUrl: string): string {
  try {
    return new URL(rpcUrl).hostname;
  } catch {
    return "solana-mainnet-rpc";
  }
}

export function isValidSolanaPubkey(value: string): boolean {
  return BASE58_PUBKEY_REGEX.test(value.trim());
}

export function isValidSolanaSignature(value: string): boolean {
  return BASE58_SIGNATURE_REGEX.test(value.trim());
}

interface JsonRpcResponse<T> {
  jsonrpc?: string;
  id?: number | string | null;
  result?: T;
  error?: {
    code?: number;
    message?: string;
    data?: unknown;
  };
}

export interface SolanaRpcCallOptions {
  rpcUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Executes a single read-only Solana JSON-RPC 2.0 POST call with SSRF validation
 * and an AbortController timeout (default 8 seconds).
 */
export async function solanaRpcCall<T>(
  method: string,
  params: unknown[],
  options?: SolanaRpcCallOptions
): Promise<T> {
  const safeUrl = resolveSafeRpcUrl(options?.rpcUrl);
  const hostLabel = redactRpcEndpointLabel(safeUrl);
  const timeoutMs = Math.max(
    100,
    Math.min(60_000, options?.timeoutMs ?? DEFAULT_RPC_TIMEOUT_MS)
  );
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;

  if (typeof fetchFn !== "function") {
    throw new Error("Global fetch implementation is unavailable.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(safeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(
        `Solana RPC (${hostLabel}) HTTP ${response.status} on "${method}".`
      );
    }

    let payload: JsonRpcResponse<T>;
    try {
      payload = (await response.json()) as JsonRpcResponse<T>;
    } catch {
      throw new Error(
        `Solana RPC (${hostLabel}) returned invalid JSON for "${method}".`
      );
    }

    if (payload.error) {
      const code = payload.error.code ?? -32000;
      const msg = payload.error.message ?? "Unknown JSON-RPC error";
      throw new Error(
        `Solana RPC (${hostLabel}) error ${code} on "${method}": ${msg}`
      );
    }

    return payload.result as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Solana RPC (${hostLabel}) timed out after ${timeoutMs}ms on "${method}".`
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
