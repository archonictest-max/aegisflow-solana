#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { runTreasurySimulation } from "../src/lib/engine/simulator";
import { exportSubmissionEvidence } from "../src/lib/evidence/exporter";
import {
  formatBps,
  formatSignedUsdc,
  formatSol,
  formatUsdc,
  shortenAddress,
  toMicroUsdc,
} from "../src/lib/format";
import { DEMO_EVIDENCE_BUNDLE } from "../src/lib/presets";
import {
  verifyAgentTransactions,
  verifyAgentWallet,
} from "../src/lib/solana/verifier";
import {
  MarketRegimeSchema,
  SimulationScenarioSchema,
  type MarketRegime,
  type SimulationScenario,
} from "../src/lib/types";

interface ParsedFlags {
  flags: Record<string, string | boolean>;
  positionals: string[];
}

function parseArgs(argv: string[]): ParsedFlags {
  const flags: Record<string, string | boolean> = {};
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--") continue;

    if (token.startsWith("--")) {
      const stripped = token.slice(2);
      const eqIdx = stripped.indexOf("=");
      if (eqIdx !== -1) {
        const key = stripped.slice(0, eqIdx);
        const val = stripped.slice(eqIdx + 1);
        flags[key] = val;
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[stripped] = next;
          i += 1;
        } else {
          flags[stripped] = true;
        }
      }
    } else {
      positionals.push(token);
    }
  }

  return { flags, positionals };
}

function getStringFlag(
  flags: Record<string, string | boolean>,
  key: string
): string | undefined {
  const val = flags[key];
  return typeof val === "string" ? val : undefined;
}

function getNumberFlag(
  flags: Record<string, string | boolean>,
  key: string,
  fallback: number
): number {
  const raw = getStringFlag(flags, key);
  if (raw === undefined) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric value for --${key}: "${raw}"`);
  }
  return parsed;
}

function printUsage(): void {
  console.log(`AegisFlow Companion CLI

Usage:
  pnpm aegis:simulate -- --capital 30 --regime balanced --scenario sideways [--days 18] [--apy-bps 780] [--sol-price 180] [--json]
  pnpm aegis:verify   -- --wallet <PUBKEY> [--sol-price 180] [--sigs sig1,sig2] [--json]
  pnpm aegis:export   -- --demo [--out /tmp/aegis-check.md] [--json-out /tmp/aegis-check.json]

Environment (optional, read-only):
  SOLANA_RPC_URL   Custom HTTPS Solana mainnet RPC URL (loopback/private hosts blocked)
`);
}

async function handleSimulate(flags: Record<string, string | boolean>): Promise<void> {
  const capitalUsdc = getNumberFlag(flags, "capital", 30);
  const days = Math.trunc(getNumberFlag(flags, "days", 18));
  const kaminoApyBps = Math.trunc(getNumberFlag(flags, "apy-bps", 780));
  const initialSolPriceUsd = getNumberFlag(flags, "sol-price", 180);
  const swapFeeBps = Math.trunc(getNumberFlag(flags, "swap-fee-bps", 25));

  const regimeRaw = getStringFlag(flags, "regime") ?? "balanced";
  const scenarioRaw = getStringFlag(flags, "scenario") ?? "sideways";

  const regime: MarketRegime = MarketRegimeSchema.parse(regimeRaw);
  const scenario: SimulationScenario = SimulationScenarioSchema.parse(scenarioRaw);

  const result = runTreasurySimulation({
    totalCapitalMicroUsdc: toMicroUsdc(capitalUsdc),
    regime,
    scenario,
    days,
    kaminoApyBps,
    initialSolPriceUsd,
    swapFeeBps,
  });

  if (flags.json === true) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const s = result.summary;
  console.log(
    `\nAegisFlow Deterministic ${result.input.days}-Day Treasury Simulation`
  );
  console.log("=".repeat(60));
  console.log(
    `Capital: ${formatUsdc(s.initialCapitalMicroUsdc)}  |  Regime: ${regime}  |  Scenario: ${scenario}`
  );
  console.log(`Seed:    ${result.deterministicSeed}`);
  console.log("-".repeat(60));
  console.log("Initial Allocation (exact micro-USDC conservation):");
  for (const slice of result.allocation.slices) {
    console.log(
      `  • ${slice.label.padEnd(30)} ${formatUsdc(slice.amountMicroUsdc).padStart(12)} (${formatBps(slice.targetBps)})`
    );
  }
  console.log("-".repeat(60));
  console.log(
    `Final Value:         ${formatUsdc(s.finalPortfolioValueMicroUsdc)} (${formatSignedUsdc(s.netPnlMicroUsdc)}, ${formatBps(s.netPnlBps)})`
  );
  console.log(
    `Kamino Yield:        ${formatUsdc(s.totalKaminoYieldMicroUsdc, 4)} (@ ${formatBps(result.input.kaminoApyBps)} APY)`
  );
  console.log(
    `SOL DCA Acquired:    ${formatSol(s.totalDcaSolLamports, 6)} (final SOL $${s.finalSolPriceUsd.toFixed(2)})`
  );
  console.log(
    `Total Fee Drag:      ${formatUsdc(s.totalFeeDragMicroUsdc, 4)} (${formatBps(s.feeDragBps)})`
  );
  console.log(
    `MultiHopper Routes:  ${s.totalCompletedRoutes} one-way routes | Unique Principal: ${formatUsdc(s.totalUniqueRoutedMicroUsdc)}`
  );
  console.log(
    `Ace Paid Requests:   ${s.totalAcePaidRequests} (est. ${formatUsdc(s.estimatedAceCreditsUsdMicro)} off-chain credits)`
  );
  console.log(`Max Drawdown:        ${formatBps(s.maxDrawdownBps)}`);
  console.log(
    `Activity Proxy:      ${s.finalArenaActivityProxyScore}/100 (internal proxy — NOT OOBE's XP formula)`
  );
  console.log(
    `Checks:              Capital>=20=${s.meetsBountyCapitalMinimum ? "PASS" : "FAIL"} | MultiHopper=${s.meetsMultiHopperMinimum ? "PASS" : "FAIL"} | Ace>=5=${s.meetsAcePaidMinimum ? "PASS" : "FAIL"}\n`
  );
}

async function handleVerify(flags: Record<string, string | boolean>): Promise<void> {
  const walletAddress = getStringFlag(flags, "wallet");
  if (!walletAddress) {
    throw new Error("Missing required flag: --wallet <SOLANA_PUBKEY>");
  }

  const solPriceUsd = getNumberFlag(flags, "sol-price", 180);
  const sigsRaw = getStringFlag(flags, "sigs");
  const signatures = sigsRaw
    ? sigsRaw
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const rpcUrl = process.env.SOLANA_RPC_URL;
  const walletResult = await verifyAgentWallet(
    { walletAddress, solPriceUsd },
    { rpcUrl }
  );

  const txResult =
    signatures.length > 0
      ? await verifyAgentTransactions(
          { signatures, expectedAgentWallet: walletAddress },
          { rpcUrl }
        )
      : undefined;

  if (flags.json === true) {
    console.log(JSON.stringify({ wallet: walletResult, transactions: txResult ?? null }, null, 2));
    return;
  }

  console.log("\nAegisFlow Live Read-Only Solana Mainnet Verification");
  console.log("=".repeat(60));
  console.log(`RPC Host:      ${walletResult.rpcEndpointLabel}`);
  console.log(`Wallet:        ${walletResult.walletAddress}`);
  console.log(`Explorer:      ${walletResult.explorerUrl}`);
  console.log(`USDC Balance:  ${walletResult.usdcBalanceFormatted}`);
  console.log(
    `SOL Balance:   ${walletResult.solBalanceFormatted} (≈ ${formatUsdc(walletResult.solValueMicroUsdc)} @ $${solPriceUsd.toFixed(2)})`
  );
  console.log(
    `Total Value:   ${formatUsdc(walletResult.totalValueMicroUsdc)} — ${walletResult.meetsMinimumCapital ? "PASS (>= 20 USDC)" : "BELOW 20 USDC MIN"}`
  );

  if (txResult) {
    console.log("-".repeat(60));
    console.log(
      `Transactions:  ${txResult.foundCount}/${txResult.totalRequested} found | ${txResult.succeededCount} succeeded | ${txResult.inWindowCount} in window | ${txResult.agentMatchedCount} agent-signed`
    );
    for (const r of txResult.records) {
      const status = !r.found
        ? "MISSING"
        : r.succeeded
          ? "OK"
          : `ERR(${r.errSummary ?? "failed"})`;
      console.log(
        `  • ${shortenAddress(r.signature, 8, 8)}  ${status.padEnd(10)}  inWindow=${r.withinChallengeWindow ? "Y" : "N"}  ${r.explorerUrl}`
      );
    }
    if (txResult.warnings.length > 0) {
      console.log("Warnings:");
      for (const w of txResult.warnings) {
        console.log(`  ! ${w}`);
      }
    }
  }
  console.log("");
}

async function handleExport(flags: Record<string, string | boolean>): Promise<void> {
  const inputPath = getStringFlag(flags, "in");
  const useDemo = flags.demo === true || !inputPath;

  let bundleInput = DEMO_EVIDENCE_BUNDLE;
  if (!useDemo && inputPath) {
    const rawJson = fs.readFileSync(path.resolve(inputPath), "utf8");
    bundleInput = JSON.parse(rawJson);
  }

  const exported = exportSubmissionEvidence(bundleInput);
  const outPath = getStringFlag(flags, "out");
  const jsonOutPath = getStringFlag(flags, "json-out");

  if (outPath) {
    const resolved = path.resolve(outPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, exported.submissionMarkdown, "utf8");
    console.log(
      `Wrote SUBMISSION.md (${exported.submissionMarkdown.length} bytes, readiness ${exported.overallReadinessScore}/100, mode=${exported.mode}, isDemo=${exported.isDemoData}) -> ${resolved}`
    );
  }

  if (jsonOutPath) {
    const resolvedJson = path.resolve(jsonOutPath);
    fs.mkdirSync(path.dirname(resolvedJson), { recursive: true });
    fs.writeFileSync(resolvedJson, exported.bundleJson, "utf8");
    console.log(
      `Wrote evidence-bundle.json (${exported.bundleJson.length} bytes) -> ${resolvedJson}`
    );
  }

  if (!outPath && !jsonOutPath) {
    if (flags.json === true) {
      console.log(exported.bundleJson);
    } else {
      console.log(exported.submissionMarkdown);
    }
  }
}

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  const command = rawArgs.find((a) => !a.startsWith("-") && a !== "--");
  const rest = command
    ? rawArgs.filter((a, idx) => idx !== rawArgs.indexOf(command))
    : rawArgs;
  const { flags } = parseArgs(rest);

  if (!command || flags.help === true || command === "help") {
    printUsage();
    return;
  }

  switch (command) {
    case "simulate":
      await handleSimulate(flags);
      break;
    case "verify":
      await handleVerify(flags);
      break;
    case "export":
      await handleExport(flags);
      break;
    default:
      throw new Error(`Unknown command "${command}". Run with --help for usage.`);
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
