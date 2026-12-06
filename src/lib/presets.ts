import { buildDefaultSplitPlan } from "./engine/dag-router";
import { runTreasurySimulation } from "./engine/simulator";
import {
  ACE_MCP_ENDPOINTS,
  MIN_BOUNTY_CAPITAL_MICRO_USDC,
  REQUIRED_X_HANDLES,
  SOLANA_EXPLORER_BASE_URL,
  USDC_MINT_MAINNET,
  type AceRequestReceipt,
  type DagRouteEdge,
  type DagVaultNode,
  type EvidenceBundleInput,
  type MandatePolicy,
  type ProtocolId,
  type SocialPostRecord,
  type SwapRecord,
  type TrackId,
  type TxVerificationResult,
  type WalletVerificationResult,
} from "./types";

export const SOL_MINT_MAINNET =
  "So11111111111111111111111111111111111111112" as const;

export type CapitalPresetId = "lean20" | "balanced30" | "enhanced50";

export interface CapitalPreset {
  id: CapitalPresetId;
  label: string;
  description: string;
  policy: MandatePolicy;
}

export interface ArenaPlaybookDay {
  day: number;
  date: string;
  title: string;
  focus: string;
  tracks: TrackId[];
  actions: string[];
  estimatedFeeUsd: string;
  deliverables: string;
}

export interface XThreadPreset {
  id: string;
  title: string;
  tracks: TrackId[];
  requiredHandles: string[];
  tweets: string[];
}

export interface SteveCapitalBlueprint {
  id: string;
  name: string;
  role: string;
  protocolScope: ProtocolId[];
  summary: string;
  configJson: string;
  promptText?: string;
}

const CORE_ALLOWLIST: ProtocolId[] = [
  "kamino",
  "jupiter",
  "orca",
  "raydium",
  "meteora",
  "multihopper",
  "magicblock",
  "acedatacloud",
];

export const CAPITAL_PRESETS: Record<CapitalPresetId, CapitalPreset> = {
  lean20: {
    id: "lean20",
    label: "20 USDC — Lean Minimum",
    description:
      "Exact Steve Capital Main Bounty threshold (20 USDC eq.) optimized for principal preservation and minimal gas/swap drag.",
    policy: {
      totalCapitalMicroUsdc: 20_000_000,
      regime: "defensive",
      maxSingleTxMicroUsdc: 4_000_000,
      maxDailySpendMicroUsdc: 6_000_000,
      maxSlippageBps: 40,
      minSolGasReserveLamports: 15_000_000, // 0.015 SOL
      maxWeeklyDrawdownBps: 350, // 3.50%
      reverseSwapCooldownMinutes: 720,
      minRouteTransferMicroUsdc: 500_000,
      allowedProtocols: [
        "kamino",
        "jupiter",
        "orca",
        "multihopper",
        "magicblock",
        "acedatacloud",
      ],
      requireTrmScreening: true,
      killSwitchActive: false,
    },
  },
  balanced30: {
    id: "balanced30",
    label: "30 USDC — Recommended Balanced",
    description:
      "Default AegisFlow profile: 60% Kamino yield core, 20% guarded SOL DCA, 10% SOL gas buffer, 10% non-circular MultiHopper + MagicBlock reserve.",
    policy: {
      totalCapitalMicroUsdc: 30_000_000,
      regime: "balanced",
      maxSingleTxMicroUsdc: 6_000_000,
      maxDailySpendMicroUsdc: 10_000_000,
      maxSlippageBps: 50,
      minSolGasReserveLamports: 25_000_000, // 0.025 SOL
      maxWeeklyDrawdownBps: 500, // 5.00%
      reverseSwapCooldownMinutes: 720,
      minRouteTransferMicroUsdc: 500_000,
      allowedProtocols: [...CORE_ALLOWLIST],
      requireTrmScreening: true,
      killSwitchActive: false,
    },
  },
  enhanced50: {
    id: "enhanced50",
    label: "50 USDC — Enhanced Multi-Sink",
    description:
      "Expanded lean capital enabling larger Kamino core, broader multi-DEX DCA coverage, and higher unique-principal MultiHopper splits.",
    policy: {
      totalCapitalMicroUsdc: 50_000_000,
      regime: "opportunistic",
      maxSingleTxMicroUsdc: 10_000_000,
      maxDailySpendMicroUsdc: 18_000_000,
      maxSlippageBps: 60,
      minSolGasReserveLamports: 30_000_000, // 0.030 SOL
      maxWeeklyDrawdownBps: 650, // 6.50%
      reverseSwapCooldownMinutes: 720,
      minRouteTransferMicroUsdc: 500_000,
      allowedProtocols: [...CORE_ALLOWLIST],
      requireTrmScreening: true,
      killSwitchActive: false,
    },
  },
};

export const DEFAULT_MANDATE_POLICY: MandatePolicy =
  CAPITAL_PRESETS.balanced30.policy;

// Strictly acyclic vault topology (Commander -> 4 terminal sinks)
export const DEFAULT_DAG_NODES: DagVaultNode[] = [
  {
    id: "commander_vault",
    label: "Commander Vault",
    role: "commander",
    protocol: "multihopper",
    isSink: false,
    x: 120,
    y: 215,
    description:
      "Steve Capital root treasury vault governed by AegisFlow Commander guardrails.",
  },
  {
    id: "kamino_yield_vault",
    label: "Kamino Yield Sink",
    role: "yield_sink",
    protocol: "kamino",
    isSink: true,
    x: 560,
    y: 65,
    description:
      "Terminal USDC lending sink earning conservative Kamino Finance yield.",
  },
  {
    id: "cold_savings_vault",
    label: "Cold Savings Sink",
    role: "savings_sink",
    protocol: "multihopper",
    isSink: true,
    x: 560,
    y: 165,
    description:
      "One-way principal preservation vault; zero return loops permitted.",
  },
  {
    id: "gas_reserve_vault",
    label: "Gas Reserve Sink",
    role: "gas_sink",
    protocol: "orca",
    isSink: true,
    x: 560,
    y: 265,
    description:
      "Dedicated SOL fee & rent buffer funded strictly one-way from Commander.",
  },
  {
    id: "magicblock_private_vault",
    label: "MagicBlock Private Reserve",
    role: "private_sink",
    protocol: "magicblock",
    isSink: true,
    x: 560,
    y: 365,
    description:
      "Private SPL reserve sink routed via MagicBlock confidential transfer channel.",
  },
];

// Default 6.00 USDC sample split across the 4 terminal sinks (strictly acyclic)
export const DEFAULT_DAG_EDGES: DagRouteEdge[] = buildDefaultSplitPlan(
  6_000_000,
  true
);

// Toggleable INVALID return edge for demonstrating DFS cycle detection on /router
export const CIRCULAR_DEMO_EDGE: DagRouteEdge = {
  id: "route-invalid-circular-loop",
  from: "cold_savings_vault",
  to: "commander_vault",
  amountMicroUsdc: 1_500_000,
  hops: 2,
  channel: "multihopper",
  purpose:
    "INVALID DEMO LOOP: Return flow from Cold Savings back to Commander (must be blocked by DFS)",
  trmScreened: true,
};

// Clearly synthetic base58 identifiers (valid Solana alphabet, NO 0/O/I/l)
const DEMO_WALLET_PUBKEY =
  "Aeg1sF1owDemoWa11et1111111111111111111111111"; // 44 chars
const DEMO_TX_SIG_1 =
  "2Aeg1sDemoTxKaminoYie1d11111111111111111111111111111111111111111111111111111111111111111"; // 88 chars
const DEMO_TX_SIG_2 =
  "3Aeg1sDemoTxMu1tiHopper11111111111111111111111111111111111111111111111111111111111111111"; // 88 chars
const DEMO_TX_SIG_3 =
  "4Aeg1sDemoTxJupiterDca11111111111111111111111111111111111111111111111111111111111111111"; // 88 chars

export const DEMO_SWAP_HISTORY: SwapRecord[] = [
  {
    id: "demo-swap-1",
    protocol: "jupiter",
    inputMint: USDC_MINT_MAINNET,
    outputMint: SOL_MINT_MAINNET,
    amountInMicroUsdc: 1_500_000,
    amountOutUnits: 8_333_333,
    timestampIso: "2026-12-07T14:00:00Z",
    regimeAtExecution: "balanced",
    regimeChanged: false,
    reason: "[DEMO] Scheduled Day 2 guarded SOL micro-DCA via Jupiter",
    txSignature: DEMO_TX_SIG_3,
  },
  {
    id: "demo-swap-2",
    protocol: "orca",
    inputMint: USDC_MINT_MAINNET,
    outputMint: SOL_MINT_MAINNET,
    amountInMicroUsdc: 1_250_000,
    amountOutUnits: 6_868_131,
    timestampIso: "2026-12-09T14:15:00Z",
    regimeAtExecution: "balanced",
    regimeChanged: false,
    reason: "[DEMO] Scheduled Day 4 guarded SOL micro-DCA via Orca Whirlpool",
  },
  {
    id: "demo-swap-3",
    protocol: "meteora",
    inputMint: USDC_MINT_MAINNET,
    outputMint: SOL_MINT_MAINNET,
    amountInMicroUsdc: 1_500_000,
    amountOutUnits: 8_196_721,
    timestampIso: "2026-12-12T15:30:00Z",
    regimeAtExecution: "balanced",
    regimeChanged: false,
    reason: "[DEMO] Scheduled Day 7 SOL micro-DCA via Meteora DLMM",
  },
  {
    id: "demo-swap-4",
    protocol: "raydium",
    inputMint: USDC_MINT_MAINNET,
    outputMint: SOL_MINT_MAINNET,
    amountInMicroUsdc: 1_750_000,
    amountOutUnits: 9_459_459,
    timestampIso: "2026-12-15T16:00:00Z",
    regimeAtExecution: "balanced",
    regimeChanged: false,
    reason: "[DEMO] Scheduled Day 10 SOL micro-DCA via Raydium CLMM",
  },
];

// 6 distinct synthetic demo paid receipts — explicitly flagged isDemo: true
export const DEMO_ACE_RECEIPTS: AceRequestReceipt[] = [
  {
    id: "demo-ace-1",
    stepIndex: 1,
    service: "serp_search",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_search",
    promptSummary:
      "Solana ecosystem liquidity flows and December 2026 macro USD rate outlook for balanced 30 USDC micro-treasury",
    fundingSource: "paid_credits",
    creditsCharged: 0.05,
    status: "success",
    requestId: "DEMO-REQ-SERP-001",
    timestampIso: "2026-12-08T10:05:00Z",
    outputSummary:
      "[DEMO] Synthetic preview receipt: Neutral-to-positive liquidity trend; supports Balanced regime (+14 sentiment).",
    isDemo: true,
  },
  {
    id: "demo-ace-2",
    stepIndex: 2,
    service: "serp_news",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_news",
    promptSummary:
      "Recent security advisories, TVL shifts, and governance proposals for Kamino, Jupiter, Orca, and Meteora",
    fundingSource: "paid_credits",
    creditsCharged: 0.05,
    status: "success",
    requestId: "DEMO-REQ-NEWS-002",
    timestampIso: "2026-12-09T10:12:00Z",
    outputSummary:
      "[DEMO] Synthetic preview receipt: Zero critical security alerts detected across allowlisted Solana protocols.",
    isDemo: true,
  },
  {
    id: "demo-ace-3",
    stepIndex: 3,
    service: "serp_search",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_search",
    promptSummary:
      "Benchmark Solana mainnet USDC lending APY vs native SOL staking yield across Kamino and Save",
    fundingSource: "paid_credits",
    creditsCharged: 0.05,
    status: "success",
    requestId: "DEMO-REQ-YIELD-003",
    timestampIso: "2026-12-11T11:00:00Z",
    outputSummary:
      "[DEMO] Synthetic preview receipt: Kamino USDC reserve competitive at ~7.80% APY with deep utilization buffer.",
    isDemo: true,
  },
  {
    id: "demo-ace-4",
    stepIndex: 4,
    service: "image_gen",
    mcpServerUrl: ACE_MCP_ENDPOINTS.flux,
    toolName: "flux_generate_image",
    promptSummary:
      "Minimal dark fintech 16:9 infographic illustration for AegisFlow Weekly Treasury Briefing in balanced regime",
    fundingSource: "paid_credits",
    creditsCharged: 0.2,
    status: "success",
    requestId: "DEMO-REQ-FLUX-004",
    timestampIso: "2026-12-13T12:20:00Z",
    outputSummary:
      "[DEMO] Synthetic preview receipt: Generated 16:9 obsidian/emerald/cyan weekly treasury header card.",
    isDemo: true,
  },
  {
    id: "demo-ace-5",
    stepIndex: 5,
    service: "voice_audio",
    mcpServerUrl: ACE_MCP_ENDPOINTS.suno,
    toolName: "suno_generate_audio",
    promptSummary:
      "Calm 45-second fintech briefing audio cue summarizing AegisFlow Kamino yield core and zero-cycle DAG health",
    fundingSource: "paid_credits",
    creditsCharged: 0.25,
    status: "success",
    requestId: "DEMO-REQ-AUDIO-005",
    timestampIso: "2026-12-16T09:45:00Z",
    outputSummary:
      "[DEMO] Synthetic preview receipt: Generated 45s treasury audio recap clip for X Spaces / thread attachment.",
    isDemo: true,
  },
  {
    id: "demo-ace-6",
    stepIndex: 6,
    service: "video_gen",
    mcpServerUrl: ACE_MCP_ENDPOINTS.seedance,
    toolName: "seedance_generate_video",
    promptSummary:
      "Smooth 6-second dark-mode motion graphic of one-way emerald and cyan flows splitting into four terminal vaults",
    fundingSource: "paid_credits",
    creditsCharged: 0.4,
    status: "success",
    requestId: "DEMO-REQ-VIDEO-006",
    timestampIso: "2026-12-18T16:10:00Z",
    outputSummary:
      "[DEMO] Synthetic preview receipt: Rendered 6s animated MP4 loop illustrating strict non-circular routing.",
    isDemo: true,
  },
];

export const DEMO_SOCIAL_POSTS: SocialPostRecord[] = [
  {
    id: "demo-post-main",
    url: "https://x.com/aegisflow_demo/status/1000000000000000001",
    track: "main",
    content:
      "[DEMO] Introducing AegisFlow — our 4-agent Solana micro-treasury sentinel built on @SteveCapitalOS for the @OOBEonSol challenge. Deterministic micro-USDC guardrails, Kamino yield core & zero-wash compliance.",
    postedAtIso: "2026-12-08T18:00:00Z",
    detectedHandles: ["@OOBEonSol", "@SteveCapitalOS"],
    isDemo: true,
  },
  {
    id: "demo-post-multihopper",
    url: "https://x.com/aegisflow_demo/status/1000000000000000002",
    track: "multihopper",
    content:
      "[DEMO] How AegisRouter keeps @Multihopper transfers strictly compliant on @SteveCapitalOS (@OOBEonSol): 3-color DFS cycle check, historical reversal guard, TRM screening & unique principal counted once.",
    postedAtIso: "2026-12-12T18:00:00Z",
    detectedHandles: ["@OOBEonSol", "@SteveCapitalOS", "@Multihopper"],
    isDemo: true,
  },
  {
    id: "demo-post-ace",
    url: "https://x.com/aegisflow_demo/status/1000000000000000003",
    track: "acedatacloud",
    content:
      "[DEMO] 6 distinct paid @acedatacloud MCP calls power AegisIntel on @SteveCapitalOS (@OOBEonSol): macro SERP, protocol risk news, yield benchmark, 16:9 infographic, 45s audio brief & 6s video loop.",
    postedAtIso: "2026-12-18T18:00:00Z",
    detectedHandles: ["@OOBEonSol", "@SteveCapitalOS", "@acedatacloud"],
    isDemo: true,
  },
];

export const DEMO_WALLET_RESULT: WalletVerificationResult = {
  walletAddress: DEMO_WALLET_PUBKEY,
  mode: "demo",
  rpcEndpointLabel: "demo-preset.aegisflow.local",
  verifiedAtIso: "2026-12-18T18:30:00Z",
  slot: 318_420_912,
  solBalanceLamports: 33_333_333, // ~0.0333 SOL (~$6.00 @ $180)
  solBalanceFormatted: "0.0333 SOL",
  usdcBalanceMicroUsdc: 24_000_000, // 24.00 USDC
  usdcBalanceFormatted: "24.00 USDC",
  usdcMint: USDC_MINT_MAINNET,
  solPriceUsdUsed: 180,
  solValueMicroUsdc: 6_000_000,
  totalValueMicroUsdc: 30_000_000,
  meetsMinimumCapital: true,
  minimumCapitalMicroUsdc: MIN_BOUNTY_CAPITAL_MICRO_USDC,
  explorerUrl: `${SOLANA_EXPLORER_BASE_URL}/address/${DEMO_WALLET_PUBKEY}`,
};

export const DEMO_TX_RESULT: TxVerificationResult = {
  mode: "demo",
  rpcEndpointLabel: "demo-preset.aegisflow.local",
  verifiedAtIso: "2026-12-18T18:30:00Z",
  expectedAgentWallet: DEMO_WALLET_PUBKEY,
  totalRequested: 3,
  foundCount: 3,
  succeededCount: 3,
  inWindowCount: 3,
  agentMatchedCount: 3,
  totalFeeLamports: 45_000,
  records: [
    {
      signature: DEMO_TX_SIG_1,
      found: true,
      finalized: true,
      succeeded: true,
      slot: 317_100_120,
      blockTime: 1796652000, // 2026-12-07T14:00:00Z
      blockTimeIso: "2026-12-07T14:00:00Z",
      withinChallengeWindow: true,
      feeLamports: 15_000,
      feePayer: DEMO_WALLET_PUBKEY,
      matchesAgentWallet: true,
      signerAddresses: [DEMO_WALLET_PUBKEY],
      programIds: ["KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD"],
      label: "[DEMO] Kamino USDC Core Deposit",
      explorerUrl: `${SOLANA_EXPLORER_BASE_URL}/tx/${DEMO_TX_SIG_1}`,
    },
    {
      signature: DEMO_TX_SIG_2,
      found: true,
      finalized: true,
      succeeded: true,
      slot: 317_620_445,
      blockTime: 1796911200, // 2026-12-10T14:00:00Z
      blockTimeIso: "2026-12-10T14:00:00Z",
      withinChallengeWindow: true,
      feeLamports: 15_000,
      feePayer: DEMO_WALLET_PUBKEY,
      matchesAgentWallet: true,
      signerAddresses: [DEMO_WALLET_PUBKEY],
      programIds: ["TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"],
      label: "[DEMO] MultiHopper One-Way DAG Split",
      explorerUrl: `${SOLANA_EXPLORER_BASE_URL}/tx/${DEMO_TX_SIG_2}`,
    },
    {
      signature: DEMO_TX_SIG_3,
      found: true,
      finalized: true,
      succeeded: true,
      slot: 318_040_880,
      blockTime: 1797170400, // 2026-12-13T14:00:00Z
      blockTimeIso: "2026-12-13T14:00:00Z",
      withinChallengeWindow: true,
      feeLamports: 15_000,
      feePayer: DEMO_WALLET_PUBKEY,
      matchesAgentWallet: true,
      signerAddresses: [DEMO_WALLET_PUBKEY],
      programIds: ["JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4"],
      label: "[DEMO] Jupiter Guarded SOL Micro-DCA",
      explorerUrl: `${SOLANA_EXPLORER_BASE_URL}/tx/${DEMO_TX_SIG_3}`,
    },
  ],
  warnings: [
    "Demo preset dataset loaded — replace with live Solana mainnet transaction signatures before submitting.",
  ],
};

const DEFAULT_DEMO_SIM = runTreasurySimulation({
  totalCapitalMicroUsdc: 30_000_000,
  regime: "balanced",
  scenario: "sideways",
});

export const DEMO_EVIDENCE_BUNDLE: EvidenceBundleInput = {
  projectName: "AegisFlow",
  agentName: "AegisFlow Commander",
  mode: "demo",
  repoUrl: "",
  liveAppUrl: "",
  steveArenaUrl: "",
  wallet: DEMO_WALLET_RESULT,
  agentWalletAddress: DEMO_WALLET_PUBKEY,
  policy: DEFAULT_MANDATE_POLICY,
  dagRoutes: DEFAULT_DAG_EDGES,
  historicalDagRoutes: [],
  swaps: DEMO_SWAP_HISTORY,
  verifiedTransactions: DEMO_TX_RESULT.records,
  aceReceipts: DEMO_ACE_RECEIPTS,
  socialPosts: DEMO_SOCIAL_POSTS,
  simulationSummary: DEFAULT_DEMO_SIM.summary,
  notes:
    "Synthetic DEMO bundle generated by AegisFlow presets. Run live RPC verification in /verify and attach real paid Ace Data Cloud receipts before Dec 24, 2026 22:59 UTC.",
  generatedAtIso: "2026-12-18T18:30:00Z",
};

// 18-day Arena execution playbook (Day 1: 2026-12-06 -> Day 18: 2026-12-24)
export const ARENA_PLAYBOOK_DAYS: ArenaPlaybookDay[] = [
  {
    day: 1,
    date: "2026-12-06",
    title: "Wallet Bootstrap & Commander Deployment",
    focus: "Account setup, funding >= 20 USDC eq., hard mandate guardrails",
    tracks: ["main"],
    actions: [
      "Sign into steve.oobeprotocol.ai and create AegisFlow Commander + 3 sub-agents.",
      "Fund the Steve Capital agent wallet with 30 USDC (min 20 USDC eq.) + ~0.03 SOL gas.",
      "Apply Balanced policy guardrails ($6 max tx, $10/day cap, 0.50% max slippage, 5% weekly drawdown breaker).",
    ],
    estimatedFeeUsd: "$0.005",
    deliverables: "Live agent wallet address + verified >= 20 USDC balance screenshot",
  },
  {
    day: 2,
    date: "2026-12-07",
    title: "Kamino Core Yield & MCP Workspace Wiring",
    focus: "Deploy principal-preserving yield core + connect partner MCPs",
    tracks: ["main", "multihopper", "acedatacloud"],
    actions: [
      "Deposit 60% USDC core into Kamino USDC vault via AegisYield (SAP MCP).",
      "Connect MultiHopper MCP and verify TRM Labs screening toggle inside MCP Workspace.",
      "Fund purchased Ace Data Cloud credits at platform.acedata.cloud (NOT free trial).",
    ],
    estimatedFeeUsd: "$0.01",
    deliverables: "Kamino deposit tx signature + MCP connection proof",
  },
  {
    day: 3,
    date: "2026-12-08",
    title: "Ace Paid Request #1 + Launch Thread",
    focus: "Macro liquidity scan & public X launch announcement",
    tracks: ["main", "acedatacloud"],
    actions: [
      "Execute Ace paid step #1 (`serp_google_search`: macro liquidity & Solana catalysts).",
      "Log request ID & paid credit deduction in AegisFlow /intel.",
      "Publish X Thread #1 (Master Launch) tagging @OOBEonSol, @SteveCapitalOS, @Multihopper, @acedatacloud.",
    ],
    estimatedFeeUsd: "$0.05 (Ace credits)",
    deliverables: "Ace receipt #1 + live Launch X thread URL",
  },
  {
    day: 4,
    date: "2026-12-09",
    title: "First MultiHopper Non-Circular Route + SOL DCA",
    focus: "Prove TRM-screened one-way routing and guarded swap execution",
    tracks: ["main", "multihopper"],
    actions: [
      "Execute MultiHopper route #1: Commander -> Cold Savings Sink (one-way, zero return).",
      "Run guarded SOL micro-DCA #1 via Jupiter (slippage <= 50 bps).",
      "Verify both finalized signatures in AegisFlow /verify.",
    ],
    estimatedFeeUsd: "$0.02",
    deliverables: "2 finalized Solana Explorer tx links",
  },
  {
    day: 5,
    date: "2026-12-10",
    title: "Ace Paid Request #2 — Protocol Risk News",
    focus: "Security & TVL health scan across allowlisted Solana protocols",
    tracks: ["acedatacloud"],
    actions: [
      "Execute Ace paid step #2 (`serp_google_news`: Kamino/Jupiter/Orca/Meteora news).",
      "Confirm zero active security advisories; log sentiment score and receipt ID.",
    ],
    estimatedFeeUsd: "$0.05 (Ace credits)",
    deliverables: "Ace receipt #2 + protocol risk confirmation note",
  },
  {
    day: 6,
    date: "2026-12-11",
    title: "Orca Whirlpool Micro-DCA & Gas Audit",
    focus: "Protocol breadth across Solana DEX liquidity venues",
    tracks: ["main"],
    actions: [
      "Run guarded SOL micro-DCA #2 routed via Orca Whirlpool.",
      "Confirm SOL gas reserve remains safely above 0.025 SOL floor.",
    ],
    estimatedFeeUsd: "$0.015",
    deliverables: "Orca swap signature + gas floor check",
  },
  {
    day: 7,
    date: "2026-12-12",
    title: "MultiHopper Route #2 + Deep-Dive Thread",
    focus: "Gas reserve sink funding & educational DAG compliance showcase",
    tracks: ["multihopper", "main"],
    actions: [
      "Execute MultiHopper route #2: Commander -> Gas Reserve Sink (one-way).",
      "Verify unique-principal-counted-once accounting in /router.",
      "Publish X Thread #2 (MultiHopper Non-Circular DAG) tagging @Multihopper, @OOBEonSol, @SteveCapitalOS.",
    ],
    estimatedFeeUsd: "$0.015",
    deliverables: "Route #2 tx link + X Thread #2 URL",
  },
  {
    day: 8,
    date: "2026-12-13",
    title: "Ace Paid Request #3 — Yield Benchmark",
    focus: "Cross-venue APY validation for Kamino core allocation",
    tracks: ["acedatacloud", "main"],
    actions: [
      "Execute Ace paid step #3 (`serp_google_search`: Solana USDC lending vs SOL staking APY).",
      "Compare realized Kamino APY against benchmark; keep core untouched if competitive.",
    ],
    estimatedFeeUsd: "$0.05 (Ace credits)",
    deliverables: "Ace receipt #3 + APY review snapshot",
  },
  {
    day: 9,
    date: "2026-12-14",
    title: "MagicBlock Private Reserve Transfer",
    focus: "Optional ecosystem breadth via private SPL sink allocation",
    tracks: ["main", "multihopper"],
    actions: [
      "Execute one-way private SPL allocation into MagicBlock Private Reserve Sink.",
      "Record route edge with channel `magicblock_private` in DAG audit log.",
    ],
    estimatedFeeUsd: "$0.01",
    deliverables: "MagicBlock transfer tx link",
  },
  {
    day: 10,
    date: "2026-12-15",
    title: "Mid-Challenge Check & Ace Paid Request #4",
    focus: "Generate 16:9 infographic hero card for weekly report",
    tracks: ["acedatacloud", "main"],
    actions: [
      "Execute Ace paid step #4 (`flux_generate_image` or `seedream`: 16:9 weekly briefing card).",
      "Run guarded SOL micro-DCA #3 via Meteora DLMM for venue diversity.",
      "Run anti-wash audit across all swaps & routes (target 100/100 CLEAN).",
    ],
    estimatedFeeUsd: "$0.21",
    deliverables: "16:9 infographic artifact + Ace receipt #4 + Meteora tx link",
  },
  {
    day: 11,
    date: "2026-12-16",
    title: "MultiHopper Route #3 & Mid-Arena Update",
    focus: "Consistent non-circular transfer cadence & Steve Arena visibility",
    tracks: ["multihopper", "main"],
    actions: [
      "Execute MultiHopper route #3: Commander -> Kamino Yield Sink (accrued buffer top-up).",
      "Post Mid-Challenge Arena progress update attaching the Ace-generated 16:9 infographic.",
    ],
    estimatedFeeUsd: "$0.015",
    deliverables: "Route #3 tx link + mid-challenge X update",
  },
  {
    day: 12,
    date: "2026-12-17",
    title: "Ace Paid Request #5 — 45s Audio Recap",
    focus: "Cross the >= 5 distinct paid Ace requests qualification threshold!",
    tracks: ["acedatacloud"],
    actions: [
      "Execute Ace paid step #5 (`suno_generate_audio` or active Steve Capital voice MCP).",
      "Confirm /intel qualification bar hits 5/5 distinct paid requests.",
    ],
    estimatedFeeUsd: "$0.25 (Ace credits)",
    deliverables: "45s audio brief + Ace receipt #5 (5/5 threshold crossed)",
  },
  {
    day: 13,
    date: "2026-12-18",
    title: "Raydium CLMM Micro-DCA",
    focus: "Steady low-slippage execution & Arena daily consistency",
    tracks: ["main"],
    actions: [
      "Run guarded SOL micro-DCA #4 via Raydium CLMM (check slippage <= 50 bps).",
      "Review weekly drawdown vs. 5.00% circuit breaker limit.",
    ],
    estimatedFeeUsd: "$0.015",
    deliverables: "Raydium tx signature",
  },
  {
    day: 14,
    date: "2026-12-19",
    title: "Ace Paid Request #6 — 6s Promo Video Loop",
    focus: "Bonus 6th paid request (+ safety margin above 5 minimum) + X Thread #3",
    tracks: ["acedatacloud", "main"],
    actions: [
      "Execute Ace paid step #6 (`seedance_generate_video`: 6s one-way DAG motion graphic).",
      "Publish X Thread #3 (Ace Data Cloud Intel Pipeline) tagging @acedatacloud, @OOBEonSol, @SteveCapitalOS.",
    ],
    estimatedFeeUsd: "$0.40 (Ace credits)",
    deliverables: "6s MP4 video loop + Ace receipt #6 + X Thread #3 URL",
  },
  {
    day: 15,
    date: "2026-12-20",
    title: "MultiHopper Route #4 — Cold Savings Lock",
    focus: "Increment unique non-circular transfer count responsibly",
    tracks: ["multihopper"],
    actions: [
      "Execute MultiHopper route #4: Commander -> Cold Savings Sink (one-way).",
      "Confirm zero historical edge reversals across entire Dec 6–20 log.",
    ],
    estimatedFeeUsd: "$0.015",
    deliverables: "Route #4 tx signature",
  },
  {
    day: 16,
    date: "2026-12-21",
    title: "Optional Ace Platform Usage Audit & Final DCA",
    focus: "Export official Ace paid-credit usage ledger + final micro-DCA",
    tracks: ["main", "acedatacloud"],
    actions: [
      "Run optional Ace step #7 (`platform_get_usage` via mcp.acedata.cloud/mcp) to capture balance & paid history proof.",
      "Execute final scheduled micro-DCA if spot budget remains.",
    ],
    estimatedFeeUsd: "$0.01",
    deliverables: "Ace credit usage screenshot + final DCA signature",
  },
  {
    day: 17,
    date: "2026-12-22",
    title: "Full Pre-Submission Mainnet Verification",
    focus: "Batch-verify all signatures, wallet >= 20 USDC & X tags in /verify",
    tracks: ["main", "multihopper", "acedatacloud"],
    actions: [
      "Paste all mainnet tx signatures (up to 25) into AegisFlow /verify for live RPC audit.",
      "Verify live wallet balance remains >= 20 USDC eq. (with buffer for SOL price fluctuation).",
      "Confirm all 3 track scorecards read 100/100 READY with zero demo flags.",
    ],
    estimatedFeeUsd: "$0.00",
    deliverables: "Draft SUBMISSION.md + evidence-bundle.json",
  },
  {
    day: 18,
    date: "2026-12-24",
    title: "Final Showcase Thread & Superteam Earn Submit",
    focus: "Dec 23–24 final lock & submission before Dec 24 22:59 UTC deadline",
    tracks: ["main", "multihopper", "acedatacloud"],
    actions: [
      "Re-verify wallet snapshot and publish Final Recap X thread with demo clip + architecture SVG.",
      "Export final SUBMISSION.md & evidence-bundle.json (no secrets, no private keys).",
      "Submit entry on Superteam Earn at least 2 hours before Dec 24, 2026 22:59 UTC.",
    ],
    estimatedFeeUsd: "$0.00",
    deliverables: "Confirmed Superteam Earn submission receipt across all 3 tracks",
  },
];

// Every single tweet MUST remain strictly <= 280 characters (verified in Vitest!)
export const X_THREAD_PRESETS: XThreadPreset[] = [
  {
    id: "master-launch",
    title: "Thread 1 — Master AegisFlow Launch & 4-Agent Architecture",
    tracks: ["main", "multihopper", "acedatacloud"],
    requiredHandles: [...REQUIRED_X_HANDLES.all],
    tweets: [
      "1/ Introducing AegisFlow — an autonomous Solana micro-treasury & routing sentinel built on @SteveCapitalOS for the @OOBEonSol challenge.\n\n1 Commander + 3 specialist sub-agents, wired to @Multihopper & @acedatacloud MCP.\n\nDesigned for lean 20–50 USDC capital. Thread:",
      "2/ Why micro-treasury? Anyone can brag about giant wallets. Managing 30 USDC over 18 days forces real discipline:\n- Exact integer micro-USDC accounting\n- Strict slippage & single-tx caps\n- SOL gas floor protection\n- Zero wash trading",
      "3/ AegisFlow's 4-agent hierarchy:\n- Commander: guardrails, 5% drawdown breaker & kill switch\n- AegisYield: Kamino USDC core + Jupiter/Orca/Meteora/Raydium DCA\n- AegisRouter: @Multihopper DAG splits + MagicBlock sink\n- AegisIntel: @acedatacloud paid briefings",
      "4/ Every action passes a 10-rule deterministic policy gate before touching mainnet: kill switch, allowlist, per-tx cap, daily cap, slippage bps, SOL gas floor, drawdown breaker, dust guard, and TRM Labs screening.",
      "5/ Companion dashboard + CLI (`pnpm aegis:simulate | verify | export`) verify live Solana mainnet balances (USDC mint EPjFWdd5...TDt1v), batch tx signatures, DAG acyclicity, and export a judge-ready SUBMISSION.md.\n\nFollowing our 18-day run on @SteveCapitalOS!",
    ],
  },
  {
    id: "multihopper-dag",
    title: "Thread 2 — MultiHopper Non-Circular DAG Routing Deep-Dive",
    tracks: ["multihopper", "main"],
    requiredHandles: [...REQUIRED_X_HANDLES.multihopper],
    tweets: [
      "1/ Circular transfers (`A -> B -> A`) invalidate bounty entries. Here's how AegisRouter enforces strict non-circular @Multihopper routing inside @SteveCapitalOS (@OOBEonSol):",
      "2/ Every route lives on a Directed Acyclic Graph (DAG):\nCommander Vault splits strictly ONE-WAY into 4 terminal sinks:\n- Kamino Yield Sink\n- Cold Savings Sink\n- SOL Gas Reserve Sink\n- MagicBlock Private Reserve",
      "3/ Before execution, `dag-router.ts` runs BOTH 3-color DFS and Kahn's topological sort:\n- Blocks self-transfers (`A -> A`)\n- Extracts exact cycle paths (`A -> B -> C -> A`)\n- Rejects historical edge reversals across the entire Dec 6–24 window",
      "4/ Honest volume accounting: a 3-hop 2.00 USDC @Multihopper transfer counts as 2.00 USDC unique principal — NOT 6.00 USDC.\n\nWe also enforce a dust floor and TRM Labs screening flag before Token-2022 wrapper routing. Try the interactive loop-injector on `/router`!",
    ],
  },
  {
    id: "ace-intel-pipeline",
    title: "Thread 3 — Ace Data Cloud 6-Step Multimedia Intel Pipeline",
    tracks: ["acedatacloud", "main"],
    requiredHandles: [...REQUIRED_X_HANDLES.acedatacloud],
    tweets: [
      "1/ AegisIntel turns @acedatacloud hosted MCP servers into a 6-step autonomous treasury briefing pipeline on @SteveCapitalOS (@OOBEonSol) — using purchased paid credits, zero repetitive spam:",
      "2/ Steps 1–3 (Market & Risk Intel via `serp.mcp.acedata.cloud`):\n1. Macro liquidity & Solana catalysts scan\n2. Kamino/Jupiter/Orca/Meteora security news\n3. USDC lending vs SOL staking APY benchmark\n\nOutput drives our regime: Defensive, Balanced, or Opportunistic.",
      "3/ Steps 4–6 (Multi-Modal Showcase Artifacts):\n4. 16:9 weekly infographic card (Flux / Seedream MCP)\n5. 45s narrated treasury status brief (Audio MCP)\n6. 6s animated one-way DAG promo clip (Seedance MCP)",
      "4/ Built-in qualification auditor checks every receipt: strictly excludes free-trial credits, failed/dry-run calls, and duplicate normalized prompts — verifying >= 5 distinct paid @acedatacloud calls before submission.",
    ],
  },
  {
    id: "arena-final-recap",
    title: "Thread 4 — 18-Day Final Submission Recap Template",
    tracks: ["main", "multihopper", "acedatacloud"],
    requiredHandles: [...REQUIRED_X_HANDLES.all],
    tweets: [
      "1/ Final recap: AegisFlow completed its 18-day run in the @OOBEonSol @SteveCapitalOS Agent Challenge!\n\n- Working capital preserved (>= 20 USDC eq.)\n- Zero circular @Multihopper loops\n- 6 distinct paid @acedatacloud MCP calls\n- 100% read-only mainnet verified",
      "2/ Verification highlights:\n- Wallet & finalized tx signatures verified against Solana mainnet JSON-RPC\n- All multi-hop routes audited with unique principal counted once\n- Anti-wash report: CLEAN (100/100)\n\nExplorer links & full evidence bundle in our submission below!",
      "3/ Lessons from managing lean autonomous capital on Solana: strict integer math, hard circuit breakers, non-circular vault sinks, and grounded AI market briefings beat noisy high-frequency churning.\n\nThanks @OOBEonSol @SteveCapitalOS @Multihopper @acedatacloud!",
    ],
  },
];

export const STEVE_CAPITAL_BLUEPRINTS: SteveCapitalBlueprint[] = [
  {
    id: "commander",
    name: "AegisFlow Commander",
    role: "Master Guardrail & Regime Orchestrator",
    protocolScope: [...CORE_ALLOWLIST],
    summary:
      "Owns policy limits, converts AegisIntel sentiment into Defensive / Balanced / Opportunistic allocations, enforces the 5% weekly drawdown circuit breaker, and delegates tasks to specialist sub-agents.",
    configJson: JSON.stringify(
      {
        name: "AegisFlow Commander",
        network: "solana-mainnet-beta",
        role: "coordinator",
        agentWalletPlaceholder: "<YOUR_AGENT_WALLET_PUBKEY>",
        usdcMint: USDC_MINT_MAINNET,
        defaultRegime: "balanced",
        guardrails: {
          minCapitalUsdc: 20,
          targetCapitalUsdc: 30,
          maxSingleTxUsdc: 6,
          maxDailySpendUsdc: 10,
          maxSlippageBps: 50,
          minSolGasReserveSol: 0.025,
          maxWeeklyDrawdownBps: 500,
          reverseSwapCooldownMinutes: 720,
          requireTrmScreening: true,
          killSwitchActive: false,
        },
        subAgents: ["AegisYield", "AegisRouter", "AegisIntel"],
      },
      null,
      2
    ),
    promptText: `You are AegisFlow Commander, an autonomous Solana micro-treasury sentinel operating inside Steve Capital on mainnet-beta.

CORE OBJECTIVES:
1. Preserve working capital (>= 20 USDC equivalent at all times; target 30 USDC).
2. Maintain consistent, genuine, low-fee Arena activity through Dec 24, 2026 22:59 UTC.
3. Enforce strict anti-wash and non-circularity rules across every sub-agent.

HARD GUARDRAILS (NEVER OVERRIDE):
- Max single transaction: 6.00 USDC
- Max daily spend: 10.00 USDC
- Max slippage: 50 bps (0.50%)
- Minimum SOL gas reserve: 0.025 SOL (25,000,000 lamports)
- Weekly drawdown circuit breaker: 5.00% (500 bps) -> pause & notify owner
- Reverse swap cooldown: 720 minutes (12h) unless AegisIntel triggers a documented regime change
- MultiHopper routes: STRICTLY ONE-WAY DAG only (zero A->A, zero A->B->A, zero historical reversals); TRM Labs screening REQUIRED.
- NEVER request, display, or store owner private keys or API secrets in plain logs.`,
  },
  {
    id: "aegis-yield",
    name: "AegisYield",
    role: "Core Yield & Guarded Micro-DCA Sub-Agent",
    protocolScope: ["kamino", "jupiter", "orca", "raydium", "meteora"],
    summary:
      "Manages the Kamino USDC lending core (60% balanced) and spaced one-way SOL micro-DCA swaps across Jupiter, Orca, Meteora, and Raydium.",
    configJson: JSON.stringify(
      {
        name: "AegisYield",
        parentAgent: "AegisFlow Commander",
        protocols: ["kamino", "jupiter", "orca", "raydium", "meteora"],
        allocationTargetsBps: {
          defensive: { kamino_yield: 7000, spot_dca: 1000 },
          balanced: { kamino_yield: 6000, spot_dca: 2000 },
          opportunistic: { kamino_yield: 4500, spot_dca: 3500 },
        },
        dcaCadenceHours: 48,
        maxSlippageBps: 50,
        prohibitReverseSwapWithinMinutes: 720,
      },
      null,
      2
    ),
  },
  {
    id: "aegis-router",
    name: "AegisRouter",
    role: "MultiHopper DAG & MagicBlock Private Reserve Sub-Agent",
    protocolScope: ["multihopper", "magicblock"],
    summary:
      "Executes genuine one-way TRM-screened Token-2022 wrapper transfers into terminal sinks and MagicBlock private SPL reserve splits.",
    configJson: JSON.stringify(
      {
        name: "AegisRouter",
        parentAgent: "AegisFlow Commander",
        protocols: ["multihopper", "magicblock"],
        sourceVault: "commander_vault",
        allowedTerminalSinks: [
          { id: "kamino_yield_vault", address: "<KAMINO_SINK_PUBKEY>" },
          { id: "cold_savings_vault", address: "<COLD_SAVINGS_PUBKEY>" },
          { id: "gas_reserve_vault", address: "<GAS_RESERVE_PUBKEY>" },
          { id: "magicblock_private_vault", address: "<MAGICBLOCK_SINK_PUBKEY>" },
        ],
        minRouteTransferUsdc: 0.5,
        enforceStrictDag: true,
        rejectHistoricalReversals: true,
        requireTrmScreening: true,
        countMultiHopPrincipalOnce: true,
      },
      null,
      2
    ),
  },
  {
    id: "aegis-intel",
    name: "AegisIntel",
    role: "Ace Data Cloud 6-Step Multimedia Intel Sub-Agent",
    protocolScope: ["acedatacloud"],
    summary:
      "Executes 6 distinct paid Ace Data Cloud MCP requests (macro SERP, protocol risk news, yield benchmark, 16:9 infographic, 45s audio brief, 6s video clip) to score market regime.",
    configJson: JSON.stringify(
      {
        name: "AegisIntel",
        parentAgent: "AegisFlow Commander",
        protocol: "acedatacloud",
        fundingPolicy: "paid_credits_only",
        excludeFreeTrialCredits: true,
        minDistinctPaidRequests: 5,
        plannedPaidRequests: 6,
        endpoints: ACE_MCP_ENDPOINTS,
        authHeaderPlaceholder: "Bearer <YOUR_ACEDATACLOUD_API_TOKEN>",
      },
      null,
      2
    ),
  },
  {
    id: "mcp-workspace",
    name: "Steve Capital MCP Workspace Template",
    role: "Partner MCP Server Connection Config (Placeholders Only)",
    protocolScope: ["multihopper", "acedatacloud", "kamino", "jupiter"],
    summary:
      "Copy-paste MCP Workspace template wiring OOBE SAP, MultiHopper, and Ace Data Cloud hosted HTTP MCP endpoints. Replace placeholder tokens inside Steve Capital UI only — never commit real secrets.",
    configJson: JSON.stringify(
      {
        schemaVersion: "1.0.0",
        note: "Placeholders only — enter real API tokens strictly inside Steve Capital MCP Workspace or local gitignored .env.local.",
        mcpServers: {
          "oobe-sap": {
            transport: "builtin",
            enabled: true,
            protocols: ["kamino", "jupiter", "orca", "raydium", "meteora"],
          },
          multihopper: {
            transport: "partner-catalog",
            docs: "https://dev-docs.multihopper.com/guides/agentic-integration",
            trmScreeningRequired: true,
            enabled: true,
          },
          "acedata-platform": {
            transport: "streamable-http",
            url: ACE_MCP_ENDPOINTS.platform,
            headers: { Authorization: "Bearer <YOUR_ACEDATACLOUD_API_TOKEN>" },
          },
          "acedata-serp": {
            transport: "streamable-http",
            url: ACE_MCP_ENDPOINTS.serp,
            headers: { Authorization: "Bearer <YOUR_ACEDATACLOUD_API_TOKEN>" },
          },
          "acedata-flux": {
            transport: "streamable-http",
            url: ACE_MCP_ENDPOINTS.flux,
            headers: { Authorization: "Bearer <YOUR_ACEDATACLOUD_API_TOKEN>" },
          },
          "acedata-suno": {
            transport: "streamable-http",
            url: ACE_MCP_ENDPOINTS.suno,
            headers: { Authorization: "Bearer <YOUR_ACEDATACLOUD_API_TOKEN>" },
          },
          "acedata-seedance": {
            transport: "streamable-http",
            url: ACE_MCP_ENDPOINTS.seedance,
            headers: { Authorization: "Bearer <YOUR_ACEDATACLOUD_API_TOKEN>" },
          },
        },
      },
      null,
      2
    ),
  },
];
