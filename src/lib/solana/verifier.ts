import { auditCompliance } from "../engine/anti-wash";
import { formatSol, formatUsdc } from "../format";
import {
  BOUNTY_DEADLINE_ISO,
  CHALLENGE_START_ISO,
  LAMPORTS_PER_SOL,
  MICRO_USDC_PER_USDC,
  MIN_BOUNTY_CAPITAL_MICRO_USDC,
  SOLANA_EXPLORER_BASE_URL,
  TxVerificationRequestSchema,
  USDC_MINT_MAINNET,
  WalletVerificationRequestSchema,
  type SwapRecord,
  type TxVerificationRequest,
  type TxVerificationResult,
  type VerifiedTxRecord,
  type WalletVerificationRequestInput,
  type WalletVerificationResult,
} from "../types";
import {
  redactRpcEndpointLabel,
  resolveSafeRpcUrl,
  solanaRpcCall,
  type SolanaRpcCallOptions,
} from "./rpc";

interface RpcBalanceResult {
  context?: { slot?: number };
  value?: number;
}

interface RpcParsedTokenAccount {
  pubkey?: string;
  account?: {
    data?: {
      parsed?: {
        info?: {
          mint?: string;
          tokenAmount?: {
            amount?: string;
            decimals?: number;
            uiAmount?: number | null;
          };
        };
      };
    };
  };
}

interface RpcTokenAccountsResult {
  context?: { slot?: number };
  value?: RpcParsedTokenAccount[];
}

interface RpcAccountKeyObj {
  pubkey: string;
  signer?: boolean;
  writable?: boolean;
}

interface RpcInstructionLike {
  programId?: string;
  programIdIndex?: number;
}

interface RpcTransactionResult {
  slot?: number;
  blockTime?: number | null;
  meta?: {
    err: unknown;
    fee?: number;
    innerInstructions?: Array<{
      instructions?: RpcInstructionLike[];
    }>;
  } | null;
  transaction?: {
    message?: {
      accountKeys?: Array<string | RpcAccountKeyObj>;
      header?: {
        numRequiredSignatures?: number;
      };
      instructions?: RpcInstructionLike[];
    };
  };
}

const TX_BATCH_CONCURRENCY = 5;

function parseRawUsdcMicro(account: RpcParsedTokenAccount): number {
  const tokenAmount = account.account?.data?.parsed?.info?.tokenAmount;
  if (!tokenAmount) return 0;

  if (typeof tokenAmount.amount === "string" && /^\d+$/.test(tokenAmount.amount)) {
    const parsed = Number(tokenAmount.amount);
    if (Number.isSafeInteger(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  if (typeof tokenAmount.uiAmount === "number" && Number.isFinite(tokenAmount.uiAmount)) {
    return Math.max(0, Math.round(tokenAmount.uiAmount * MICRO_USDC_PER_USDC));
  }

  return 0;
}

/**
 * Performs read-only Solana mainnet verification of an agent wallet's native
 * SOL balance and canonical mainnet USDC (`EPjFWdd5...TDt1v`) SPL balance.
 */
export async function verifyAgentWallet(
  req: WalletVerificationRequestInput,
  options?: SolanaRpcCallOptions
): Promise<WalletVerificationResult> {
  const parsed = WalletVerificationRequestSchema.parse(req);
  const safeRpcUrl = resolveSafeRpcUrl(options?.rpcUrl);
  const rpcEndpointLabel = redactRpcEndpointLabel(safeRpcUrl);
  const verifiedAtIso = new Date().toISOString();

  const rpcOpts: SolanaRpcCallOptions = {
    rpcUrl: safeRpcUrl,
    fetchImpl: options?.fetchImpl,
    timeoutMs: options?.timeoutMs,
  };

  const [balanceRes, tokenRes] = await Promise.all([
    solanaRpcCall<RpcBalanceResult>(
      "getBalance",
      [parsed.walletAddress, { commitment: "finalized" }],
      rpcOpts
    ),
    solanaRpcCall<RpcTokenAccountsResult>(
      "getTokenAccountsByOwner",
      [
        parsed.walletAddress,
        { mint: USDC_MINT_MAINNET },
        { encoding: "jsonParsed", commitment: "finalized" },
      ],
      rpcOpts
    ),
  ]);

  const rawLamports = balanceRes?.value ?? 0;
  const solBalanceLamports =
    Number.isFinite(rawLamports) && rawLamports > 0
      ? Math.round(rawLamports)
      : 0;

  const tokenAccounts = Array.isArray(tokenRes?.value) ? tokenRes.value : [];
  let usdcBalanceMicroUsdc = 0;
  for (const acct of tokenAccounts) {
    usdcBalanceMicroUsdc += parseRawUsdcMicro(acct);
  }

  const slotCandidate = balanceRes?.context?.slot ?? tokenRes?.context?.slot;
  const slot =
    typeof slotCandidate === "number" &&
    Number.isInteger(slotCandidate) &&
    slotCandidate >= 0
      ? slotCandidate
      : undefined;

  const solValueMicroUsdc = Math.round(
    (solBalanceLamports / LAMPORTS_PER_SOL) *
      parsed.solPriceUsd *
      MICRO_USDC_PER_USDC
  );
  const totalValueMicroUsdc = usdcBalanceMicroUsdc + solValueMicroUsdc;
  const meetsMinimumCapital =
    totalValueMicroUsdc >= MIN_BOUNTY_CAPITAL_MICRO_USDC;

  return {
    walletAddress: parsed.walletAddress,
    mode: "live",
    rpcEndpointLabel,
    verifiedAtIso,
    slot,
    solBalanceLamports,
    solBalanceFormatted: formatSol(solBalanceLamports, 4),
    usdcBalanceMicroUsdc,
    usdcBalanceFormatted: formatUsdc(usdcBalanceMicroUsdc, 2),
    usdcMint: USDC_MINT_MAINNET,
    solPriceUsdUsed: parsed.solPriceUsd,
    solValueMicroUsdc,
    totalValueMicroUsdc,
    meetsMinimumCapital,
    minimumCapitalMicroUsdc: MIN_BOUNTY_CAPITAL_MICRO_USDC,
    explorerUrl: `${SOLANA_EXPLORER_BASE_URL}/address/${parsed.walletAddress}`,
  };
}

function extractSignersAndKeys(tx: RpcTransactionResult): {
  allKeys: string[];
  signerAddresses: string[];
  feePayer?: string;
} {
  const rawKeys = tx.transaction?.message?.accountKeys ?? [];
  const allKeys: string[] = [];
  const signerAddresses: string[] = [];
  const numRequired = tx.transaction?.message?.header?.numRequiredSignatures ?? 0;

  rawKeys.forEach((entry, idx) => {
    if (typeof entry === "string") {
      allKeys.push(entry);
      if (idx < numRequired) {
        signerAddresses.push(entry);
      }
    } else if (entry && typeof entry.pubkey === "string") {
      allKeys.push(entry.pubkey);
      if (entry.signer) {
        signerAddresses.push(entry.pubkey);
      }
    }
  });

  const feePayer = signerAddresses[0] ?? allKeys[0];
  return { allKeys, signerAddresses, feePayer };
}

function extractProgramIds(
  tx: RpcTransactionResult,
  allKeys: string[]
): string[] {
  const seen = new Set<string>();
  const recordIx = (ix: RpcInstructionLike | undefined) => {
    if (!ix) return;
    if (typeof ix.programId === "string" && ix.programId.length > 0) {
      seen.add(ix.programId);
    } else if (
      typeof ix.programIdIndex === "number" &&
      ix.programIdIndex >= 0 &&
      ix.programIdIndex < allKeys.length
    ) {
      seen.add(allKeys[ix.programIdIndex]);
    }
  };

  for (const ix of tx.transaction?.message?.instructions ?? []) {
    recordIx(ix);
  }
  for (const inner of tx.meta?.innerInstructions ?? []) {
    for (const ix of inner.instructions ?? []) {
      recordIx(ix);
    }
  }
  return Array.from(seen);
}

/**
 * Verifies up to 25 Solana mainnet transaction signatures via read-only RPC
 * (`getTransaction` with `maxSupportedTransactionVersion: 0`), validates signer
 * match, execution status (`err === null`), challenge window timestamp, runs
 * anti-wash burst screening via `auditCompliance`, and produces Explorer links.
 */
export async function verifyAgentTransactions(
  req: TxVerificationRequest,
  options?: SolanaRpcCallOptions
): Promise<TxVerificationResult> {
  const parsed = TxVerificationRequestSchema.parse(req);
  const safeRpcUrl = resolveSafeRpcUrl(options?.rpcUrl);
  const rpcEndpointLabel = redactRpcEndpointLabel(safeRpcUrl);
  const verifiedAtIso = new Date().toISOString();

  const windowStartSec = Math.floor(Date.parse(CHALLENGE_START_ISO) / 1000);
  const windowEndSec = Math.floor(Date.parse(BOUNTY_DEADLINE_ISO) / 1000);

  const rpcOpts: SolanaRpcCallOptions = {
    rpcUrl: safeRpcUrl,
    fetchImpl: options?.fetchImpl,
    timeoutMs: options?.timeoutMs,
  };

  const warnings: string[] = [];

  // Detect duplicate signatures in the input batch while preserving order
  const uniqueSigSet = new Set<string>();
  const duplicateSigs: string[] = [];
  for (const sig of parsed.signatures) {
    if (uniqueSigSet.has(sig)) {
      duplicateSigs.push(sig);
    } else {
      uniqueSigSet.add(sig);
    }
  }
  if (duplicateSigs.length > 0) {
    warnings.push(
      `Input batch contained ${duplicateSigs.length} duplicate signature(s); deduplicate before final Superteam Earn submission.`
    );
  }

  // Fetch transaction details in small concurrent chunks
  const records: VerifiedTxRecord[] = new Array(parsed.signatures.length);
  for (let start = 0; start < parsed.signatures.length; start += TX_BATCH_CONCURRENCY) {
    const chunk = parsed.signatures.slice(start, start + TX_BATCH_CONCURRENCY);
    const results = await Promise.all(
      chunk.map((signature) =>
        solanaRpcCall<RpcTransactionResult | null>(
          "getTransaction",
          [
            signature,
            {
              encoding: "jsonParsed",
              commitment: "finalized",
              maxSupportedTransactionVersion: 0,
            },
          ],
          rpcOpts
        )
      )
    );

    results.forEach((tx, offset) => {
      const idx = start + offset;
      const signature = parsed.signatures[idx];
      const label = parsed.labelBySignature?.[signature];
      const explorerUrl = `${SOLANA_EXPLORER_BASE_URL}/tx/${signature}`;

      if (!tx) {
        records[idx] = {
          signature,
          found: false,
          finalized: false,
          succeeded: false,
          withinChallengeWindow: false,
          feeLamports: 0,
          matchesAgentWallet: parsed.expectedAgentWallet ? false : undefined,
          signerAddresses: [],
          programIds: [],
          label,
          explorerUrl,
        };
        return;
      }

      const rawErr = tx.meta?.err ?? null;
      const succeeded = rawErr === null && tx.meta !== undefined && tx.meta !== null;
      const errSummary =
        rawErr !== null
          ? typeof rawErr === "string"
            ? rawErr
            : JSON.stringify(rawErr)
          : tx.meta == null
            ? "Missing transaction metadata"
            : undefined;

      const blockTime =
        typeof tx.blockTime === "number" &&
        Number.isInteger(tx.blockTime) &&
        tx.blockTime >= 0
          ? tx.blockTime
          : undefined;
      const blockTimeIso =
        blockTime !== undefined
          ? new Date(blockTime * 1000).toISOString()
          : undefined;

      const withinChallengeWindow =
        blockTime !== undefined &&
        blockTime >= windowStartSec &&
        blockTime <= windowEndSec;

      const rawFee = tx.meta?.fee ?? 0;
      const feeLamports =
        typeof rawFee === "number" && Number.isFinite(rawFee) && rawFee >= 0
          ? Math.round(rawFee)
          : 0;

      const slot =
        typeof tx.slot === "number" && Number.isInteger(tx.slot) && tx.slot >= 0
          ? tx.slot
          : undefined;

      const { allKeys, signerAddresses, feePayer } = extractSignersAndKeys(tx);
      const programIds = extractProgramIds(tx, allKeys);
      const matchesAgentWallet = parsed.expectedAgentWallet
        ? signerAddresses.includes(parsed.expectedAgentWallet)
        : undefined;

      records[idx] = {
        signature,
        found: true,
        finalized: true,
        succeeded,
        errSummary,
        slot,
        blockTime,
        blockTimeIso,
        withinChallengeWindow,
        feeLamports,
        feePayer,
        matchesAgentWallet,
        signerAddresses,
        programIds,
        label,
        explorerUrl,
      };
    });
  }

  let foundCount = 0;
  let succeededCount = 0;
  let inWindowCount = 0;
  let agentMatchedCount = 0;
  let totalFeeLamports = 0;

  for (const r of records) {
    if (r.found) foundCount += 1;
    if (r.succeeded) succeededCount += 1;
    if (r.withinChallengeWindow) inWindowCount += 1;
    if (r.matchesAgentWallet === true) agentMatchedCount += 1;
    totalFeeLamports += r.feeLamports;
  }

  const missingCount = records.length - foundCount;
  if (missingCount > 0) {
    warnings.push(
      `${missingCount} signature(s) were not found as finalized mainnet transactions.`
    );
  }

  const failedCount = foundCount - succeededCount;
  if (failedCount > 0) {
    warnings.push(
      `${failedCount} found transaction(s) failed on-chain (meta.err !== null) and do not qualify.`
    );
  }

  const outOfWindowCount = foundCount - inWindowCount;
  if (outOfWindowCount > 0) {
    warnings.push(
      `${outOfWindowCount} transaction(s) fall outside the Dec 6 – Dec 24, 2026 22:59 UTC challenge window.`
    );
  }

  if (parsed.expectedAgentWallet && agentMatchedCount < foundCount) {
    warnings.push(
      `${foundCount - agentMatchedCount} transaction(s) were not signed by expected agent wallet ${parsed.expectedAgentWallet}.`
    );
  }

  // Run lightweight timestamp burst audit across finalized successful txs
  const syntheticSwapsForBurstAudit: SwapRecord[] = records
    .filter((r) => r.found && r.succeeded && r.blockTimeIso)
    .map((r, i) => ({
      id: r.signature.slice(0, 12),
      protocol: "jupiter",
      inputMint: USDC_MINT_MAINNET,
      outputMint: `TX_OUT_${i}`,
      amountInMicroUsdc: 1_000_000,
      timestampIso: r.blockTimeIso!,
      txSignature: r.signature,
    }));

  if (syntheticSwapsForBurstAudit.length > 0) {
    const compliance = auditCompliance({
      swaps: syntheticSwapsForBurstAudit,
      auditedAtIso: verifiedAtIso,
    });
    for (const finding of compliance.findings) {
      warnings.push(`[${finding.code}] ${finding.description}`);
    }
  }

  return {
    mode: "live",
    rpcEndpointLabel,
    verifiedAtIso,
    expectedAgentWallet: parsed.expectedAgentWallet,
    totalRequested: parsed.signatures.length,
    foundCount,
    succeededCount,
    inWindowCount,
    agentMatchedCount,
    totalFeeLamports,
    records,
    warnings,
  };
}
