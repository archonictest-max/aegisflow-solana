import { NextResponse } from "next/server";
import { WalletVerificationRequestSchema } from "@/lib/types";
import { verifyAgentWallet } from "@/lib/solana/verifier";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeRpcError(err: unknown): string {
  const raw =
    err instanceof Error ? err.message : "Upstream Solana RPC request failed.";
  // Strip any query parameters (e.g. paid RPC ?api-key=...) from error text
  return raw.replace(/https?:\/\/[^\s)]+/gi, (match) => {
    try {
      const parsed = new URL(match);
      return `${parsed.protocol}//${parsed.host}`;
    } catch {
      return "[redacted-url]";
    }
  });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      { status: 400 }
    );
  }

  // Strictly ignore any client-supplied RPC URL to prevent SSRF.
  const parsed = WalletVerificationRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message:
          "Provide a valid Solana mainnet base58 public key (32-44 chars) and positive SOL/USD reference price.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const serverRpcUrl = process.env.SOLANA_RPC_URL?.trim() || undefined;
    const result = await verifyAgentWallet(parsed.data, {
      rpcUrl: serverRpcUrl,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "RPC_UPSTREAM_ERROR",
        message: sanitizeRpcError(err),
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
