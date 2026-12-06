import { evaluateAceQualification } from "../ace/pipeline";
import { auditCompliance } from "../engine/anti-wash";
import { validateDagRoutes } from "../engine/dag-router";
import {
  formatBps,
  formatSignedUsdc,
  formatSol,
  formatUsdc,
  shortenAddress,
} from "../format";
import {
  BOUNTY_DEADLINE_ISO,
  EvidenceBundleInputSchema,
  MIN_ACE_PAID_REQUESTS,
  MIN_BOUNTY_CAPITAL_MICRO_USDC,
  REQUIRED_X_HANDLES,
  SOLANA_EXPLORER_BASE_URL,
  USDC_MINT_MAINNET,
  type AceQualificationResult,
  type ComplianceAuditReport,
  type DagValidationResult,
  type EvidenceBundleInput,
  type EvidenceBundleInputParams,
  type EvidenceExportResult,
  type ReadinessCheckItem,
  type SocialPostRecord,
  type TrackId,
  type TrackReadiness,
} from "../types";

const EXPORT_SCHEMA_VERSION = "1.0.0";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Detects canonical required X `@handles` mentioned in free-form post text
 * using case-insensitive word-boundary matching so partial prefixes like
 * `@OOBEonSolana` never cause false positives.
 */
export function detectMentionedHandles(text: string): string[] {
  if (!text) return [];
  const matched: string[] = [];
  for (const canonical of REQUIRED_X_HANDLES.all) {
    const pattern = new RegExp(
      `(?<![A-Za-z0-9_])${escapeRegex(canonical)}(?![A-Za-z0-9_])`,
      "i"
    );
    if (pattern.test(text)) {
      matched.push(canonical);
    }
  }
  return matched;
}

function collectHandlesForTrack(
  posts: SocialPostRecord[],
  track: TrackId
): {
  matchedHandles: string[];
  missingHandles: string[];
  hasPostUrl: boolean;
  applicablePosts: SocialPostRecord[];
} {
  const required = [...REQUIRED_X_HANDLES[track]];
  const applicablePosts = posts.filter(
    (p) => p.track === track || p.track === "all"
  );
  const foundSet = new Set<string>();
  let hasPostUrl = false;

  for (const post of applicablePosts) {
    if (post.url && post.url.trim().length > 0) {
      hasPostUrl = true;
    }
    for (const h of detectMentionedHandles(post.content)) {
      foundSet.add(h);
    }
  }

  const matchedHandles = required.filter((h) => foundSet.has(h));
  const missingHandles = required.filter((h) => !foundSet.has(h));
  return { matchedHandles, missingHandles, hasPostUrl, applicablePosts };
}

function scoreChecks(checks: ReadinessCheckItem[]): {
  score: number;
  status: "ready" | "partial" | "missing";
} {
  if (checks.length === 0) {
    return { score: 0, status: "missing" };
  }

  let totalWeight = 0;
  let passedWeight = 0;
  let allRequiredPassed = true;
  let anyPassed = false;

  for (const item of checks) {
    const weight = item.required ? 2 : 1;
    totalWeight += weight;
    if (item.passed) {
      passedWeight += weight;
      anyPassed = true;
    } else if (item.required) {
      allRequiredPassed = false;
    }
  }

  const score =
    totalWeight > 0 ? Math.round((passedWeight / totalWeight) * 100) : 0;

  if (allRequiredPassed) {
    return { score, status: "ready" };
  }
  if (anyPassed) {
    return { score, status: "partial" };
  }
  return { score: 0, status: "missing" };
}

function computeInternalAnalysis(parsed: EvidenceBundleInput): {
  generatedAtIso: string;
  isDemoData: boolean;
  dagValidation: DagValidationResult;
  complianceAudit: ComplianceAuditReport;
  aceQualification: AceQualificationResult;
  tracks: TrackReadiness[];
} {
  const generatedAtIso = parsed.generatedAtIso ?? new Date().toISOString();

  const isDemoData =
    parsed.mode === "demo" ||
    parsed.wallet?.mode === "demo" ||
    parsed.aceReceipts.some((r) => r.isDemo === true) ||
    parsed.socialPosts.some((p) => p.isDemo === true);

  const dagValidation = validateDagRoutes(
    [],
    parsed.dagRoutes,
    parsed.historicalDagRoutes,
    parsed.policy.minRouteTransferMicroUsdc
  );

  const complianceAudit = auditCompliance({
    swaps: parsed.swaps,
    routes: parsed.dagRoutes,
    historicalRoutes: parsed.historicalDagRoutes,
    aceReceipts: parsed.aceReceipts,
    reverseSwapCooldownMinutes: parsed.policy.reverseSwapCooldownMinutes,
    auditedAtIso: generatedAtIso,
  });

  const aceQualification = evaluateAceQualification(parsed.aceReceipts);

  const walletAddress =
    parsed.wallet?.walletAddress ??
    (parsed.agentWalletAddress ? parsed.agentWalletAddress : undefined);

  const walletCapitalMicro =
    parsed.wallet?.totalValueMicroUsdc ?? parsed.policy.totalCapitalMicroUsdc;
  const walletMeetsCapital = parsed.wallet
    ? parsed.wallet.meetsMinimumCapital
    : parsed.policy.totalCapitalMicroUsdc >= MIN_BOUNTY_CAPITAL_MICRO_USDC;

  const validMainnetTxs = parsed.verifiedTransactions.filter(
    (tx) => tx.found && tx.succeeded && tx.withinChallengeWindow
  );

  const guardrailsHealthy =
    !parsed.policy.killSwitchActive &&
    parsed.policy.allowedProtocols.length > 0 &&
    parsed.policy.maxSingleTxMicroUsdc > 0 &&
    parsed.policy.maxSingleTxMicroUsdc <= parsed.policy.maxDailySpendMicroUsdc;

  // 1. Main Bounty Track (250 USDC)
  const mainSocial = collectHandlesForTrack(parsed.socialPosts, "main");
  const mainChecks: ReadinessCheckItem[] = [
    {
      id: "main-wallet",
      label: "Steve Capital agent wallet configured",
      passed: Boolean(walletAddress),
      required: true,
      detail: walletAddress
        ? `Wallet: ${shortenAddress(walletAddress, 6, 6)}`
        : "Provide the agent wallet base58 public key.",
    },
    {
      id: "main-capital",
      label: "Minimum working capital (>= 20.00 USDC eq.)",
      passed: walletMeetsCapital,
      required: true,
      detail: parsed.wallet
        ? `Balance verified at ${formatUsdc(walletCapitalMicro)} (${parsed.wallet.mode} mode).`
        : `Policy target ${formatUsdc(walletCapitalMicro)} (run live RPC check to confirm on-chain balance).`,
    },
    {
      id: "main-guardrails",
      label: "Active Commander mandate guardrails",
      passed: guardrailsHealthy,
      required: true,
      detail: guardrailsHealthy
        ? `${parsed.policy.regime} regime · ${parsed.policy.allowedProtocols.length} allowlisted protocols · max tx ${formatUsdc(parsed.policy.maxSingleTxMicroUsdc)}.`
        : "Ensure kill switch is off, allowlist is non-empty, and single-tx cap <= daily cap.",
    },
    {
      id: "main-txs",
      label: "Verified mainnet activity inside challenge window",
      passed: validMainnetTxs.length >= 1,
      required: true,
      detail:
        validMainnetTxs.length >= 1
          ? `${validMainnetTxs.length} finalized, succeeded tx(s) verified prior to ${BOUNTY_DEADLINE_ISO}.`
          : "Verify at least one succeeded mainnet tx signature executed before Dec 24, 2026 22:59 UTC.",
    },
    {
      id: "main-compliance",
      label: "Anti-wash & non-circular compliance clean",
      passed: complianceAudit.status !== "violation",
      required: true,
      detail: `Audit status: ${complianceAudit.status.toUpperCase()} (${complianceAudit.score}/100).`,
    },
    {
      id: "main-social",
      label: "Public X showcase tagging @OOBEonSol & @SteveCapitalOS",
      passed: mainSocial.missingHandles.length === 0 && mainSocial.hasPostUrl,
      required: true,
      detail:
        mainSocial.missingHandles.length === 0 && mainSocial.hasPostUrl
          ? `All required handles matched across ${mainSocial.applicablePosts.length} post(s).`
          : mainSocial.missingHandles.length > 0
            ? `Missing handle(s): ${mainSocial.missingHandles.join(", ")}.`
            : "Add the public https://x.com/... post URL.",
    },
    {
      id: "main-live-mode",
      label: "Live mainnet proof (non-demo dataset)",
      passed: !isDemoData,
      required: true,
      detail: !isDemoData
        ? "Live evidence bundle confirmed."
        : "Demo preset active — replace with real mainnet wallet, tx signatures, and live X post URLs before submitting.",
    },
    {
      id: "main-links",
      label: "Public repo / live app / Steve Arena links",
      passed: Boolean(
        parsed.repoUrl || parsed.liveAppUrl || parsed.steveArenaUrl
      ),
      required: false,
      detail:
        parsed.repoUrl || parsed.liveAppUrl || parsed.steveArenaUrl
          ? "Reference links attached for judges."
          : "Optional: attach GitHub repo, Vercel URL, and Steve Arena profile URL.",
    },
  ];
  const mainScored = scoreChecks(mainChecks);

  // 2. MultiHopper Track (125 USDC)
  const mhSocial = collectHandlesForTrack(parsed.socialPosts, "multihopper");
  const mhRoutes = parsed.dagRoutes.filter((r) => r.channel === "multihopper");
  const mhChecks: ReadinessCheckItem[] = [
    {
      id: "mh-routes-present",
      label: "Non-circular MultiHopper route(s) configured",
      passed: mhRoutes.length >= 1,
      required: true,
      detail:
        mhRoutes.length >= 1
          ? `${mhRoutes.length} MultiHopper route(s) · unique principal ${formatUsdc(dagValidation.uniquePrincipalMicroUsdc)} (counted once).`
          : "Add at least one genuine MultiHopper route.",
    },
    {
      id: "mh-acyclic",
      label: "Strict DAG acyclicity (zero cycles / self-loops / reversals)",
      passed: dagValidation.isAcyclic && dagValidation.valid,
      required: true,
      detail:
        dagValidation.isAcyclic && dagValidation.valid
          ? "3-color DFS & Kahn topological sort passed with 0 cycles and 0 historical reversals."
          : `${dagValidation.cycles.length} cycle(s), ${dagValidation.selfLoopEdgeIds.length} self-loop(s), ${dagValidation.reversedEdgeIds.length} reversal(s).`,
    },
    {
      id: "mh-trm",
      label: "TRM Labs compliance screening enabled",
      passed:
        parsed.policy.requireTrmScreening &&
        dagValidation.unscreenedEdgeIds.length === 0,
      required: true,
      detail:
        parsed.policy.requireTrmScreening &&
        dagValidation.unscreenedEdgeIds.length === 0
          ? "All routes marked TRM Labs screened."
          : `${dagValidation.unscreenedEdgeIds.length} route(s) missing TRM screening confirmation.`,
    },
    {
      id: "mh-txs",
      label: "Verified mainnet MultiHopper signature(s)",
      passed: validMainnetTxs.length >= 1,
      required: true,
      detail:
        validMainnetTxs.length >= 1
          ? `${validMainnetTxs.length} finalized signature(s) with Solana Explorer links.`
          : "Verify your live MultiHopper mainnet transaction signature(s).",
    },
    {
      id: "mh-social",
      label: "X post tagging @Multihopper, @OOBEonSol & @SteveCapitalOS",
      passed: mhSocial.missingHandles.length === 0 && mhSocial.hasPostUrl,
      required: true,
      detail:
        mhSocial.missingHandles.length === 0 && mhSocial.hasPostUrl
          ? "All 3 MultiHopper track handles detected."
          : mhSocial.missingHandles.length > 0
            ? `Missing handle(s): ${mhSocial.missingHandles.join(", ")}.`
            : "Add the public https://x.com/... post URL.",
    },
    {
      id: "mh-live-mode",
      label: "Live mainnet proof (non-demo dataset)",
      passed: !isDemoData,
      required: true,
      detail: !isDemoData
        ? "Live routing proofs confirmed."
        : "Demo preset active — replace with live MultiHopper mainnet signatures.",
    },
  ];
  const mhScored = scoreChecks(mhChecks);

  // 3. Ace Data Cloud Track ($125 value)
  const aceSocial = collectHandlesForTrack(parsed.socialPosts, "acedatacloud");
  const hasNonDemoPaidReceipts =
    parsed.aceReceipts.filter(
      (r) =>
        r.status === "success" &&
        r.fundingSource === "paid_credits" &&
        r.isDemo !== true
    ).length >= MIN_ACE_PAID_REQUESTS;

  const aceChecks: ReadinessCheckItem[] = [
    {
      id: "ace-paid-count",
      label: `>= ${MIN_ACE_PAID_REQUESTS} distinct successful paid requests (trial excluded)`,
      passed: aceQualification.qualified,
      required: true,
      detail: `${aceQualification.qualifyingPaidCount} / ${MIN_ACE_PAID_REQUESTS} qualifying paid requests (${aceQualification.excludedFreeTrialCount} trial excluded).`,
    },
    {
      id: "ace-no-duplicates",
      label: "Zero duplicate / repetitive paid prompts",
      passed: aceQualification.excludedDuplicatePromptCount === 0,
      required: true,
      detail:
        aceQualification.excludedDuplicatePromptCount === 0
          ? "Every qualifying prompt is unique."
          : `${aceQualification.excludedDuplicatePromptCount} duplicate prompt(s) excluded by anti-spam check.`,
    },
    {
      id: "ace-multimodal",
      label: "Multi-modal pipeline breadth (>= 3 distinct Ace services)",
      passed: aceQualification.distinctServicesUsed.length >= 3,
      required: false,
      detail: `${aceQualification.distinctServicesUsed.length} distinct service type(s): ${aceQualification.distinctServicesUsed.join(", ") || "none"}.`,
    },
    {
      id: "ace-social",
      label: "X post tagging @acedatacloud, @OOBEonSol & @SteveCapitalOS",
      passed: aceSocial.missingHandles.length === 0 && aceSocial.hasPostUrl,
      required: true,
      detail:
        aceSocial.missingHandles.length === 0 && aceSocial.hasPostUrl
          ? "All 3 Ace Data Cloud track handles detected."
          : aceSocial.missingHandles.length > 0
            ? `Missing handle(s): ${aceSocial.missingHandles.join(", ")}.`
            : "Add the public https://x.com/... post URL.",
    },
    {
      id: "ace-live-proof",
      label: "Live purchased-credit receipts (non-demo)",
      passed: !isDemoData && hasNonDemoPaidReceipts,
      required: true,
      detail:
        !isDemoData && hasNonDemoPaidReceipts
          ? "Live paid Ace Data Cloud request IDs attached."
          : "Demo preset active — replace with >= 5 real paid request IDs from platform.acedata.cloud.",
    },
  ];
  const aceScored = scoreChecks(aceChecks);

  const tracks: TrackReadiness[] = [
    {
      track: "main",
      name: "Main Bounty — Steve Arena",
      prizePoolLabel: "250 USDC (125 / 75 / 50)",
      targetCategory:
        "1st–3rd Place via 18-Day Consistency, Multi-Agent Depth & Guardrails",
      status: mainScored.status,
      score: mainScored.score,
      requiredHandles: [...REQUIRED_X_HANDLES.main],
      matchedHandles: mainSocial.matchedHandles,
      missingHandles: mainSocial.missingHandles,
      checks: mainChecks,
    },
    {
      track: "multihopper",
      name: "MultiHopper Routing Track",
      prizePoolLabel: "125 USDC (60 vol / 40 count / 25 best integration)",
      targetCategory:
        "Best Agent Integration (25 USDC) & Most Successful Transfers (40 USDC)",
      status: mhScored.status,
      score: mhScored.score,
      requiredHandles: [...REQUIRED_X_HANDLES.multihopper],
      matchedHandles: mhSocial.matchedHandles,
      missingHandles: mhSocial.missingHandles,
      checks: mhChecks,
      notes:
        "Intermediate MultiHopper hops are NOT multiplied into volume; unique principal is counted strictly once per completed non-circular route.",
    },
    {
      track: "acedatacloud",
      name: "Ace Data Cloud AI Track",
      prizePoolLabel: "$125 (75 USDC / $50 Ace AI credits)",
      targetCategory:
        "1st Place (75 USDC) — 6-Step Multimedia Treasury Briefing Pipeline",
      status: aceScored.status,
      score: aceScored.score,
      requiredHandles: [...REQUIRED_X_HANDLES.acedatacloud],
      matchedHandles: aceSocial.matchedHandles,
      missingHandles: aceSocial.missingHandles,
      checks: aceChecks,
      notes:
        "Transparency note: Superteam Earn sidebar displays 8 USDC slots totaling 500 USDC, while the listing body clarifies Ace Data Cloud 2nd place is $50 in Ace AI credits. Higher spend alone does not improve ranking.",
    },
  ];

  return {
    generatedAtIso,
    isDemoData,
    dagValidation,
    complianceAudit,
    aceQualification,
    tracks,
  };
}

/**
 * Evaluates track-by-track qualification readiness across Main Bounty,
 * MultiHopper, and Ace Data Cloud tracks.
 */
export function evaluateTrackReadiness(
  input: EvidenceBundleInputParams
): TrackReadiness[] {
  const parsed = EvidenceBundleInputSchema.parse(input);
  return computeInternalAnalysis(parsed).tracks;
}

function buildSubmissionMarkdown(
  parsed: EvidenceBundleInput,
  analysis: ReturnType<typeof computeInternalAnalysis>,
  overallReadinessScore: number,
  warnings: string[]
): string {
  const {
    generatedAtIso,
    isDemoData,
    dagValidation,
    complianceAudit,
    aceQualification,
    tracks,
  } = analysis;

  const lines: string[] = [];

  lines.push(`# ${parsed.projectName} — Superteam Earn Submission Evidence`);
  lines.push("");
  lines.push(
    `**Autonomous Solana Micro-Treasury & Routing Sentinel** · OOBE Protocol *Steve Capital Agent Challenge* ($500 Pool)`
  );
  lines.push(
    `- **Generated:** \`${generatedAtIso}\`  \n- **Deadline:** \`${BOUNTY_DEADLINE_ISO}\` (Dec 24, 2026 at 10:59 PM UTC)  \n- **Evidence Mode:** \`${isDemoData ? "DEMO PRESET (NOT LIVE MAINNET PROOF)" : "LIVE MAINNET VERIFIED"}\`  \n- **Overall Readiness Score:** **${overallReadinessScore}/100**`
  );
  lines.push("");

  if (isDemoData) {
    lines.push(
      "> **WARNING — DEMO DATA ACTIVE:** This export contains synthetic preview records labeled as demo data. Replace with your live Steve Capital mainnet wallet, finalized Solana transaction signatures, purchased-credit Ace Data Cloud request IDs, and live public X thread URLs before submitting on Superteam Earn."
    );
    lines.push("");
  }

  // Reference links
  lines.push("## 1. Project & Reference Links");
  lines.push("");
  lines.push(`- **Commander Agent:** ${parsed.agentName}`);
  lines.push(
    `- **GitHub Repository:** ${parsed.repoUrl ? parsed.repoUrl : "_Pending URL_"}`
  );
  lines.push(
    `- **Live Companion App:** ${parsed.liveAppUrl ? parsed.liveAppUrl : "_Pending URL_"}`
  );
  lines.push(
    `- **Steve Arena Profile:** ${parsed.steveArenaUrl ? parsed.steveArenaUrl : "_Pending URL_"}`
  );
  const walletAddr = parsed.wallet?.walletAddress || parsed.agentWalletAddress;
  lines.push(
    `- **Agent Wallet (Mainnet):** ${
      walletAddr
        ? `\`${walletAddr}\` ([Solana Explorer](${SOLANA_EXPLORER_BASE_URL}/address/${walletAddr}))`
        : "_Pending wallet address_"
    }`
  );
  lines.push("");

  // 3-Track Readiness Summary
  lines.push("## 2. Three-Track Qualification Scorecard ($500 Pool)");
  lines.push("");
  lines.push("| Track | Pool | Status | Score | Matched X Handles |");
  lines.push("| --- | --- | --- | ---: | --- |");
  for (const t of tracks) {
    const statusBadge =
      t.status === "ready"
        ? "READY"
        : t.status === "partial"
          ? "PARTIAL"
          : "MISSING";
    const handles =
      t.matchedHandles.length > 0 ? t.matchedHandles.join(", ") : "_None_";
    lines.push(
      `| **${t.name}** | ${t.prizePoolLabel} | ${statusBadge} | ${t.score}/100 | ${handles} |`
    );
  }
  lines.push("");

  for (const t of tracks) {
    lines.push(`### ${t.name} (${t.score}/100 — ${t.status.toUpperCase()})`);
    lines.push(`*Target:* ${t.targetCategory}`);
    lines.push("");
    for (const check of t.checks) {
      const box = check.passed ? "[x]" : "[ ]";
      const tag = check.required ? "Required" : "Optional";
      lines.push(`- ${box} **${check.label}** *(${tag})* — ${check.detail}`);
    }
    if (t.notes) {
      lines.push("");
      lines.push(`> *Note:* ${t.notes}`);
    }
    lines.push("");
  }

  // Wallet & Guardrails
  lines.push("## 3. Wallet Verification & Mandate Guardrails");
  lines.push("");
  if (parsed.wallet) {
    lines.push(`- **Mode:** \`${parsed.wallet.mode}\` via \`${parsed.wallet.rpcEndpointLabel}\``);
    lines.push(`- **Canonical USDC Mint:** \`${USDC_MINT_MAINNET}\``);
    lines.push(`- **USDC Balance:** ${parsed.wallet.usdcBalanceFormatted}`);
    lines.push(
      `- **SOL Balance:** ${parsed.wallet.solBalanceFormatted} (≈ ${formatUsdc(parsed.wallet.solValueMicroUsdc)} @ $${parsed.wallet.solPriceUsdUsed.toFixed(2)}/SOL)`
    );
    lines.push(
      `- **Total Value:** **${formatUsdc(parsed.wallet.totalValueMicroUsdc)}** (${parsed.wallet.meetsMinimumCapital ? "PASS >= 20.00 USDC" : "BELOW 20.00 USDC MIN"})`
    );
    if (parsed.wallet.slot !== undefined) {
      lines.push(`- **Verified Slot:** \`${parsed.wallet.slot}\``);
    }
  } else {
    lines.push(
      `- No live wallet verification snapshot attached yet. Policy target capital: **${formatUsdc(parsed.policy.totalCapitalMicroUsdc)}**.`
    );
  }
  lines.push("");
  lines.push(
    `**Policy Guardrails (${parsed.policy.regime} regime):** Max Single Tx \`${formatUsdc(parsed.policy.maxSingleTxMicroUsdc)}\` · Max Daily Spend \`${formatUsdc(parsed.policy.maxDailySpendMicroUsdc)}\` · Max Slippage \`${formatBps(parsed.policy.maxSlippageBps)}\` · SOL Gas Floor \`${formatSol(parsed.policy.minSolGasReserveLamports)}\` · Weekly Drawdown Breaker \`${formatBps(parsed.policy.maxWeeklyDrawdownBps)}\` · Reverse-Swap Cooldown \`${parsed.policy.reverseSwapCooldownMinutes}m\` · TRM Screening \`${parsed.policy.requireTrmScreening ? "REQUIRED" : "OFF"}\` · Kill Switch \`${parsed.policy.killSwitchActive ? "ACTIVE" : "OFF"}\``
  );
  lines.push("");

  // Verified Mainnet Transactions
  lines.push("## 4. Verified Solana Mainnet Transactions");
  lines.push("");
  if (parsed.verifiedTransactions.length === 0) {
    lines.push("_No transaction signatures verified yet._");
  } else {
    lines.push(
      "| # | Label | Signature | Status | In Window | Agent Signer | Fee | Explorer |"
    );
    lines.push("| ---: | --- | --- | --- | --- | --- | ---: | --- |");
    parsed.verifiedTransactions.forEach((tx, idx) => {
      const status = !tx.found
        ? "NOT FOUND"
        : tx.succeeded
          ? "FINALIZED OK"
          : `FAILED (${tx.errSummary ?? "err"})`;
      const signer =
        tx.matchesAgentWallet === undefined
          ? "N/A"
          : tx.matchesAgentWallet
            ? "MATCH"
            : "MISMATCH";
      lines.push(
        `| ${idx + 1} | ${tx.label ?? "tx"} | \`${shortenAddress(tx.signature, 8, 8)}\` | ${status} | ${tx.withinChallengeWindow ? "YES" : "NO"} | ${signer} | ${formatSol(tx.feeLamports, 6)} | [View](${tx.explorerUrl}) |`
      );
    });
  }
  lines.push("");

  // MultiHopper DAG & Anti-Wash Audit
  lines.push("## 5. MultiHopper Non-Circular DAG & Anti-Wash Audit");
  lines.push("");
  lines.push(
    `- **Graph Acyclicity:** ${dagValidation.isAcyclic ? "PASS (Strict DAG — 0 cycles)" : `FAIL (${dagValidation.cycles.length} cycle(s) detected)`}`
  );
  lines.push(
    `- **Completed Routes:** ${dagValidation.completedRouteCount} (${dagValidation.totalIntermediateHops} total intermediate hops)`
  );
  lines.push(
    `- **Unique Routed Principal (Counted Once):** **${formatUsdc(dagValidation.uniquePrincipalMicroUsdc)}** *(naive hop-weighted metric would inflate to ${formatUsdc(dagValidation.naiveHopWeightedMicroUsdc)} — strictly rejected)*`
  );
  lines.push(
    `- **Estimated Route Gas Overhead:** ${formatSol(dagValidation.estimatedTotalFeeLamports, 6)}`
  );
  lines.push(
    `- **Anti-Wash Audit Status:** **${complianceAudit.status.toUpperCase()} (${complianceAudit.score}/100)** — ${complianceAudit.summary}`
  );
  lines.push("");

  if (parsed.dagRoutes.length > 0) {
    lines.push("| Route ID | From | To | Amount | Hops | Channel | TRM |");
    lines.push("| --- | --- | --- | ---: | ---: | --- | --- |");
    for (const edge of parsed.dagRoutes) {
      lines.push(
        `| \`${edge.id}\` | \`${edge.from}\` | \`${edge.to}\` | ${formatUsdc(edge.amountMicroUsdc)} | ${edge.hops} | \`${edge.channel}\` | ${edge.trmScreened ? "PASS" : "WARN"} |`
      );
    }
    lines.push("");
  }

  // Ace Data Cloud Paid Receipts
  lines.push("## 6. Ace Data Cloud Paid MCP Receipts");
  lines.push("");
  lines.push(
    `- **Qualification:** **${aceQualification.qualified ? "QUALIFIED" : "INCOMPLETE"}** (${aceQualification.qualifyingPaidCount} / ${aceQualification.requiredPaidCount} distinct successful paid requests)`
  );
  lines.push(
    `- **Total Paid Credits Charged:** ${aceQualification.totalPaidCreditsCharged.toFixed(4)} credits`
  );
  lines.push(
    `- **Exclusions:** ${aceQualification.excludedFreeTrialCount} free-trial · ${aceQualification.excludedNonSuccessCount} non-success · ${aceQualification.excludedDuplicatePromptCount} duplicate prompts`
  );
  lines.push("");

  if (parsed.aceReceipts.length > 0) {
    lines.push(
      "| Step | Service | Tool | Funding | Status | Credits | Request ID | Demo |"
    );
    lines.push("| ---: | --- | --- | --- | --- | ---: | --- | --- |");
    for (const r of parsed.aceReceipts) {
      lines.push(
        `| ${r.stepIndex} | \`${r.service}\` | \`${r.toolName}\` | \`${r.fundingSource}\` | \`${r.status}\` | ${r.creditsCharged.toFixed(2)} | \`${r.requestId ?? "—"}\` | ${r.isDemo ? "DEMO" : "LIVE"} |`
      );
    }
    lines.push("");
  }

  // Social Posts
  lines.push("## 7. Public X Showcase Posts & Required Tag Audit");
  lines.push("");
  if (parsed.socialPosts.length === 0) {
    lines.push("_No X posts logged yet._");
  } else {
    for (const post of parsed.socialPosts) {
      const detected = detectMentionedHandles(post.content);
      const demoTag = post.isDemo ? " `[DEMO]`" : "";
      lines.push(
        `- **${post.id}** *(track: \`${post.track}\`)*${demoTag}: ${post.url ? `[Open Post](${post.url})` : "_URL pending_"} — Tags detected: ${detected.length > 0 ? detected.join(", ") : "_none_"}`
      );
    }
  }
  lines.push("");

  // Optional 18-day simulation summary
  if (parsed.simulationSummary) {
    const s = parsed.simulationSummary;
    lines.push("## 8. Deterministic 18-Day Treasury Simulation Snapshot");
    lines.push("");
    lines.push(
      `- **Initial → Final Value:** ${formatUsdc(s.initialCapitalMicroUsdc)} → **${formatUsdc(s.finalPortfolioValueMicroUsdc)}** (${formatSignedUsdc(s.netPnlMicroUsdc)}, ${formatBps(s.netPnlBps)})`
    );
    lines.push(
      `- **Accrued Kamino Yield:** ${formatUsdc(s.totalKaminoYieldMicroUsdc, 4)}`
    );
    lines.push(
      `- **Total Fee Drag (Swap + Gas):** ${formatUsdc(s.totalFeeDragMicroUsdc, 4)} (${formatBps(s.feeDragBps)})`
    );
    lines.push(
      `- **Unique Routed Principal:** ${formatUsdc(s.totalUniqueRoutedMicroUsdc)} across ${s.totalCompletedRoutes} one-way routes`
    );
    lines.push(`- **Max Drawdown:** ${formatBps(s.maxDrawdownBps)}`);
    lines.push(
      `- **Activity Completeness Proxy:** ${s.finalArenaActivityProxyScore}/100 *(${s.arenaProxyDisclaimer})*`
    );
    lines.push("");
  }

  if (warnings.length > 0) {
    lines.push("## Action Items & Warnings");
    lines.push("");
    for (const w of warnings) {
      lines.push(`- ${w}`);
    }
    lines.push("");
  }

  if (parsed.notes && parsed.notes.trim().length > 0) {
    lines.push("## Additional Notes");
    lines.push("");
    lines.push(parsed.notes.trim());
    lines.push("");
  }

  lines.push("---");
  lines.push(
    "*Security attestation: Verified strictly via read-only Solana mainnet JSON-RPC. Zero private keys, seed phrases, or live API tokens are included in this export.*"
  );

  return lines.join("\n");
}

/**
 * Generates a complete Superteam Earn submission package (`SUBMISSION.md`,
 * structured `evidence-bundle.json`, and 3-track readiness audit).
 */
export function exportSubmissionEvidence(
  input: EvidenceBundleInputParams
): EvidenceExportResult {
  const parsed = EvidenceBundleInputSchema.parse(input);
  const analysis = computeInternalAnalysis(parsed);

  const overallReadinessScore = Math.round(
    analysis.tracks.reduce((sum, t) => sum + t.score, 0) /
      Math.max(1, analysis.tracks.length)
  );

  const warnings: string[] = [];
  if (analysis.isDemoData) {
    warnings.push(
      "Bundle includes synthetic DEMO data — replace with real mainnet wallet, finalized signatures, paid Ace receipts, and live X links before submitting."
    );
  }
  if (!analysis.dagValidation.isAcyclic) {
    warnings.push(
      `DAG validation failed: ${analysis.dagValidation.cycles.length} cycle(s) detected.`
    );
  }
  if (analysis.dagValidation.unscreenedEdgeIds.length > 0) {
    warnings.push(
      `${analysis.dagValidation.unscreenedEdgeIds.length} route(s) are not marked TRM Labs screened.`
    );
  }
  if (analysis.complianceAudit.status === "violation") {
    warnings.push(
      `Anti-wash compliance audit flagged ${analysis.complianceAudit.findings.filter((f) => f.severity === "violation").length} blocking violation(s).`
    );
  }
  if (!analysis.aceQualification.qualified) {
    warnings.push(
      `Ace Data Cloud track requires ${MIN_ACE_PAID_REQUESTS} distinct successful paid requests (currently ${analysis.aceQualification.qualifyingPaidCount}).`
    );
  }
  for (const track of analysis.tracks) {
    if (track.missingHandles.length > 0) {
      warnings.push(
        `Track "${track.track}" is missing required X handle(s): ${track.missingHandles.join(", ")}.`
      );
    }
  }

  const enrichedSocialPosts = parsed.socialPosts.map((post) => ({
    ...post,
    detectedHandles: detectMentionedHandles(post.content),
    characterCount: post.content.length,
  }));

  const submissionMarkdown = buildSubmissionMarkdown(
    parsed,
    analysis,
    overallReadinessScore,
    warnings
  );

  const bundlePayload = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    generatedAtIso: analysis.generatedAtIso,
    bountyDeadlineIso: BOUNTY_DEADLINE_ISO,
    projectName: parsed.projectName,
    agentName: parsed.agentName,
    mode: parsed.mode,
    isDemoData: analysis.isDemoData,
    overallReadinessScore,
    links: {
      repoUrl: parsed.repoUrl ?? "",
      liveAppUrl: parsed.liveAppUrl ?? "",
      steveArenaUrl: parsed.steveArenaUrl ?? "",
    },
    wallet: parsed.wallet ?? null,
    agentWalletAddress:
      parsed.wallet?.walletAddress ?? parsed.agentWalletAddress ?? "",
    policy: parsed.policy,
    tracks: analysis.tracks,
    dagRoutes: parsed.dagRoutes,
    historicalDagRoutes: parsed.historicalDagRoutes,
    dagValidation: analysis.dagValidation,
    swaps: parsed.swaps,
    complianceAudit: analysis.complianceAudit,
    verifiedTransactions: parsed.verifiedTransactions,
    aceReceipts: parsed.aceReceipts,
    aceQualification: analysis.aceQualification,
    socialPosts: enrichedSocialPosts,
    simulationSummary: parsed.simulationSummary ?? null,
    warnings,
    notes: parsed.notes ?? "",
  };

  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    generatedAtIso: analysis.generatedAtIso,
    mode: parsed.mode,
    isDemoData: analysis.isDemoData,
    overallReadinessScore,
    tracks: analysis.tracks,
    dagValidation: analysis.dagValidation,
    complianceAudit: analysis.complianceAudit,
    aceQualification: analysis.aceQualification,
    submissionMarkdown,
    bundleJson: JSON.stringify(bundlePayload, null, 2),
    warnings,
  };
}
