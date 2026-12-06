import { z } from "zod";

// ============================================================================
// Canonical Constants (OOBE Protocol — Steve Capital Agent Challenge)
// ============================================================================

export const USDC_MINT_MAINNET =
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" as const;

export const USDC_DECIMALS = 6 as const;
export const MICRO_USDC_PER_USDC = 1_000_000 as const;
export const LAMPORTS_PER_SOL = 1_000_000_000 as const;
export const BPS_DENOMINATOR = 10_000 as const;

export const BOUNTY_DEADLINE_ISO = "2026-12-24T22:59:00Z" as const;
export const CHALLENGE_START_ISO = "2026-12-06T00:00:00Z" as const;
export const CHALLENGE_DURATION_DAYS = 18 as const;

/** Minimum working capital required to qualify for the Main Bounty (20 USDC). */
export const MIN_BOUNTY_CAPITAL_MICRO_USDC = 20_000_000 as const;

/** Minimum distinct successful paid Ace Data Cloud requests (trial excluded). */
export const MIN_ACE_PAID_REQUESTS = 5 as const;

/** Maximum Solana transaction signatures verified in a single RPC batch call. */
export const MAX_TX_VERIFY_BATCH = 25 as const;

export const DEFAULT_SOLANA_RPC_URL =
  "https://api.mainnet-beta.solana.com" as const;

export const SOLANA_EXPLORER_BASE_URL = "https://explorer.solana.com" as const;

export const MAX_TWEET_CHARS = 280 as const;

export const REQUIRED_X_HANDLES = {
  all: ["@OOBEonSol", "@SteveCapitalOS", "@Multihopper", "@acedatacloud"],
  main: ["@OOBEonSol", "@SteveCapitalOS"],
  multihopper: ["@Multihopper", "@OOBEonSol", "@SteveCapitalOS"],
  acedatacloud: ["@acedatacloud", "@OOBEonSol", "@SteveCapitalOS"],
} as const;

export const ACE_MCP_ENDPOINTS = {
  platform: "https://mcp.acedata.cloud/mcp",
  serp: "https://serp.mcp.acedata.cloud/mcp",
  flux: "https://flux.mcp.acedata.cloud/mcp",
  seedream: "https://seedream.mcp.acedata.cloud/mcp",
  seedance: "https://seedance.mcp.acedata.cloud/mcp",
  suno: "https://suno.mcp.acedata.cloud/mcp",
} as const;

export const REGIME_ALLOCATION_BPS = {
  defensive: {
    kamino_yield: 7_000,
    spot_dca: 1_000,
    sol_gas: 1_000,
    routing_reserve: 1_000,
  },
  balanced: {
    kamino_yield: 6_000,
    spot_dca: 2_000,
    sol_gas: 1_000,
    routing_reserve: 1_000,
  },
  opportunistic: {
    kamino_yield: 4_500,
    spot_dca: 3_500,
    sol_gas: 1_000,
    routing_reserve: 1_000,
  },
} as const;

export const BASE58_PUBKEY_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const BASE58_SIGNATURE_REGEX = /^[1-9A-HJ-NP-Za-km-z]{86,90}$/;
const ISO_8601_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2}))?$/;

// ============================================================================
// Core Primitives & Reusable Zod Schemas
// ============================================================================

/** Non-negative safe integer micro-USDC (1 USDC = 1_000_000 micro-USDC). */
export type MicroUsdc = number;
export const MicroUsdcSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

/** Signed safe integer micro-USDC (e.g. net PnL). */
export type SignedMicroUsdc = number;
export const SignedMicroUsdcSchema = z
  .number()
  .int()
  .min(-Number.MAX_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);

/** Non-negative safe integer Solana lamports (1 SOL = 1_000_000_000 lamports). */
export type Lamports = number;
export const LamportsSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

/** Integer basis points in [0, 10_000] where 100 bps = 1.00%. */
export type BasisPoints = number;
export const BasisPointsSchema = z
  .number()
  .int()
  .min(0)
  .max(BPS_DENOMINATOR);

export const SolanaPubkeySchema = z
  .string()
  .trim()
  .regex(BASE58_PUBKEY_REGEX, "Invalid Solana base58 public key (32-44 chars)");

export const SolanaSignatureSchema = z
  .string()
  .trim()
  .regex(
    BASE58_SIGNATURE_REGEX,
    "Invalid Solana base58 transaction signature (86-90 chars)"
  );

export const IsoTimestampSchema = z
  .string()
  .trim()
  .refine(
    (value) => ISO_8601_REGEX.test(value) && !Number.isNaN(Date.parse(value)),
    { message: "Must be a valid ISO-8601 date or timestamp" }
  );

export const HttpsUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must use https: protocol");

export const MarketRegimeSchema = z.enum([
  "defensive",
  "balanced",
  "opportunistic",
]);
export type MarketRegime = z.infer<typeof MarketRegimeSchema>;

export const ProtocolIdSchema = z.enum([
  "kamino",
  "jupiter",
  "orca",
  "raydium",
  "meteora",
  "multihopper",
  "magicblock",
  "acedatacloud",
]);
export type ProtocolId = z.infer<typeof ProtocolIdSchema>;

export const TrackIdSchema = z.enum(["main", "multihopper", "acedatacloud"]);
export type TrackId = z.infer<typeof TrackIdSchema>;

export const DataModeSchema = z.enum(["demo", "live"]);
export type DataMode = z.infer<typeof DataModeSchema>;

// ============================================================================
// 1. Mandates, Guardrails & Policy Evaluation
// ============================================================================

export const MandatePolicySchema = z.object({
  totalCapitalMicroUsdc: MicroUsdcSchema,
  regime: MarketRegimeSchema,
  maxSingleTxMicroUsdc: MicroUsdcSchema,
  maxDailySpendMicroUsdc: MicroUsdcSchema,
  maxSlippageBps: BasisPointsSchema,
  minSolGasReserveLamports: LamportsSchema,
  maxWeeklyDrawdownBps: BasisPointsSchema,
  reverseSwapCooldownMinutes: z.number().int().nonnegative().max(43_200),
  minRouteTransferMicroUsdc: MicroUsdcSchema,
  allowedProtocols: z.array(ProtocolIdSchema),
  requireTrmScreening: z.boolean(),
  killSwitchActive: z.boolean(),
});
export type MandatePolicy = z.infer<typeof MandatePolicySchema>;

export const ActionKindSchema = z.enum([
  "yield_deposit",
  "yield_withdraw",
  "swap_dca",
  "route_transfer",
  "private_transfer",
  "ace_briefing",
]);
export type ActionKind = z.infer<typeof ActionKindSchema>;

export const ProposedActionSchema = z.object({
  id: z.string().min(1).max(128).optional(),
  kind: ActionKindSchema,
  protocol: ProtocolIdSchema,
  amountMicroUsdc: MicroUsdcSchema,
  estimatedSlippageBps: BasisPointsSchema.default(0),
  estimatedGasLamports: LamportsSchema.default(5_000),
  trmScreened: z.boolean().optional(),
  fromVault: z.string().min(1).max(128).optional(),
  toVault: z.string().min(1).max(128).optional(),
  memo: z.string().max(280).optional(),
  timestampIso: IsoTimestampSchema.optional(),
});
export type ProposedAction = z.infer<typeof ProposedActionSchema>;
export type ProposedActionInput = z.input<typeof ProposedActionSchema>;

export const PolicyViolationCodeSchema = z.enum([
  "KILL_SWITCH_ACTIVE",
  "BELOW_MINIMUM_BOUNTY_CAPITAL",
  "PROTOCOL_NOT_ALLOWLISTED",
  "EXCEEDS_SINGLE_TX_CAP",
  "EXCEEDS_DAILY_SPEND_CAP",
  "EXCEEDS_MAX_SLIPPAGE",
  "BREACHES_SOL_GAS_FLOOR",
  "DRAWDOWN_CIRCUIT_BREAKER",
  "BELOW_DUST_THRESHOLD",
  "TRM_SCREENING_REQUIRED",
]);
export type PolicyViolationCode = z.infer<typeof PolicyViolationCodeSchema>;

export const ViolationSeveritySchema = z.enum(["block", "warning"]);
export type ViolationSeverity = z.infer<typeof ViolationSeveritySchema>;

export const PolicyViolationSchema = z.object({
  code: PolicyViolationCodeSchema,
  severity: ViolationSeveritySchema,
  message: z.string().min(1),
  field: z.string().optional(),
  actual: z.union([z.number(), z.string(), z.boolean()]).optional(),
  limit: z.union([z.number(), z.string(), z.boolean()]).optional(),
});
export type PolicyViolation = z.infer<typeof PolicyViolationSchema>;

export const ActionHistoryStateSchema = z.object({
  dailySpentMicroUsdc: MicroUsdcSchema,
  currentSolGasLamports: LamportsSchema,
  currentWeeklyDrawdownBps: BasisPointsSchema,
  completedTxCountToday: z.number().int().nonnegative().optional(),
  lastActionTimestampIso: IsoTimestampSchema.optional(),
});
export type ActionHistoryState = z.infer<typeof ActionHistoryStateSchema>;

export const PolicyEvaluationResultSchema = z.object({
  allowed: z.boolean(),
  violations: z.array(PolicyViolationSchema),
  blockingCount: z.number().int().nonnegative(),
  warningCount: z.number().int().nonnegative(),
  riskScore: z.number().int().min(0).max(100),
  evaluatedAtIso: IsoTimestampSchema,
  summary: z.string(),
});
export type PolicyEvaluationResult = z.infer<
  typeof PolicyEvaluationResultSchema
>;

export interface SteveCapitalMandateExport {
  schemaVersion: string;
  agentName: string;
  network: "solana-mainnet-beta";
  usdcMint: typeof USDC_MINT_MAINNET;
  exportedAtIso: string;
  regime: MarketRegime;
  guardrails: {
    totalCapitalUsdc: string;
    totalCapitalMicroUsdc: MicroUsdc;
    maxSingleTxUsdc: string;
    maxSingleTxMicroUsdc: MicroUsdc;
    maxDailySpendUsdc: string;
    maxDailySpendMicroUsdc: MicroUsdc;
    maxSlippageBps: BasisPoints;
    minSolGasReserveSol: string;
    minSolGasReserveLamports: Lamports;
    maxWeeklyDrawdownBps: BasisPoints;
    reverseSwapCooldownMinutes: number;
    minRouteTransferMicroUsdc: MicroUsdc;
    requireTrmScreening: boolean;
    killSwitchActive: boolean;
  };
  allowedProtocols: ProtocolId[];
  antiAbusePolicy: {
    enforceStrictDag: true;
    prohibitCircularTransfers: true;
    prohibitSelfTransfers: true;
    countMultiHopPrincipalOnce: true;
    prohibitWashTrading: true;
  };
}

// ============================================================================
// 2. Capital Allocator
// ============================================================================

export const AllocationBucketIdSchema = z.enum([
  "kamino_yield",
  "spot_dca",
  "sol_gas",
  "routing_reserve",
]);
export type AllocationBucketId = z.infer<typeof AllocationBucketIdSchema>;

export const AllocationRoleSchema = z.enum([
  "core_yield",
  "growth_dca",
  "gas_buffer",
  "routing_sink",
]);
export type AllocationRole = z.infer<typeof AllocationRoleSchema>;

export const AllocationSliceSchema = z.object({
  id: AllocationBucketIdSchema,
  label: z.string().min(1),
  protocol: ProtocolIdSchema,
  targetBps: BasisPointsSchema,
  actualBps: BasisPointsSchema,
  amountMicroUsdc: MicroUsdcSchema,
  role: AllocationRoleSchema,
  color: z.string().min(1),
  description: z.string(),
});
export type AllocationSlice = z.infer<typeof AllocationSliceSchema>;

export const AllocationPlanSchema = z.object({
  regime: MarketRegimeSchema,
  totalCapitalMicroUsdc: MicroUsdcSchema,
  allocatedMicroUsdc: MicroUsdcSchema,
  remainderAssignedTo: AllocationBucketIdSchema,
  remainderMicroUsdc: MicroUsdcSchema,
  totalBps: BasisPointsSchema,
  meetsBountyMinimum: z.boolean(),
  slices: z.array(AllocationSliceSchema),
});
export type AllocationPlan = z.infer<typeof AllocationPlanSchema>;

// ============================================================================
// 3. MultiHopper Non-Circular DAG Router
// ============================================================================

export const DagNodeRoleSchema = z.enum([
  "owner",
  "commander",
  "subagent",
  "yield_sink",
  "gas_sink",
  "savings_sink",
  "private_sink",
  "external",
]);
export type DagNodeRole = z.infer<typeof DagNodeRoleSchema>;

export const DagVaultNodeSchema = z.object({
  id: z.string().min(1).max(128),
  label: z.string().min(1).max(128),
  role: DagNodeRoleSchema,
  address: SolanaPubkeySchema.optional(),
  protocol: ProtocolIdSchema.optional(),
  isSink: z.boolean(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
  description: z.string().optional(),
});
export type DagVaultNode = z.infer<typeof DagVaultNodeSchema>;

export const RouteChannelSchema = z.enum(["multihopper", "magicblock_private"]);
export type RouteChannel = z.infer<typeof RouteChannelSchema>;

export const DagRouteEdgeSchema = z.object({
  id: z.string().min(1).max(128),
  from: z.string().min(1).max(128),
  to: z.string().min(1).max(128),
  amountMicroUsdc: MicroUsdcSchema,
  hops: z.number().int().min(1).max(16).default(1),
  channel: RouteChannelSchema,
  purpose: z.string().min(1).max(280),
  trmScreened: z.boolean(),
  timestampIso: IsoTimestampSchema.optional(),
  txSignature: SolanaSignatureSchema.optional(),
});
export type DagRouteEdge = z.infer<typeof DagRouteEdgeSchema>;
export type DagRouteEdgeInput = z.input<typeof DagRouteEdgeSchema>;

export const DagIssueCodeSchema = z.enum([
  "SELF_TRANSFER",
  "CYCLE_DETECTED",
  "HISTORICAL_EDGE_REVERSAL",
  "BELOW_DUST_FLOOR",
  "MISSING_TRM_SCREENING",
  "INVALID_HOP_COUNT",
  "UNKNOWN_NODE",
]);
export type DagIssueCode = z.infer<typeof DagIssueCodeSchema>;

export const DagValidationIssueSchema = z.object({
  code: DagIssueCodeSchema,
  severity: ViolationSeveritySchema,
  edgeId: z.string().optional(),
  message: z.string().min(1),
  cyclePath: z.array(z.string()).optional(),
});
export type DagValidationIssue = z.infer<typeof DagValidationIssueSchema>;

export const DagValidationResultSchema = z.object({
  valid: z.boolean(),
  isAcyclic: z.boolean(),
  topologicalOrder: z.array(z.string()),
  cycles: z.array(z.array(z.string())),
  reversedEdgeIds: z.array(z.string()),
  selfLoopEdgeIds: z.array(z.string()),
  dustEdgeIds: z.array(z.string()),
  unscreenedEdgeIds: z.array(z.string()),
  issues: z.array(DagValidationIssueSchema),
  uniquePrincipalMicroUsdc: MicroUsdcSchema,
  naiveHopWeightedMicroUsdc: MicroUsdcSchema,
  completedRouteCount: z.number().int().nonnegative(),
  totalIntermediateHops: z.number().int().nonnegative(),
  estimatedBaseFeeLamports: LamportsSchema,
  estimatedPriorityFeeLamports: LamportsSchema,
  estimatedToken2022OverheadLamports: LamportsSchema,
  estimatedTotalFeeLamports: LamportsSchema,
});
export type DagValidationResult = z.infer<typeof DagValidationResultSchema>;

// ============================================================================
// 4. Anti-Wash & Compliance Auditor
// ============================================================================

export const SwapRecordSchema = z.object({
  id: z.string().min(1).max(128),
  protocol: ProtocolIdSchema,
  inputMint: z.string().min(1).max(64),
  outputMint: z.string().min(1).max(64),
  amountInMicroUsdc: MicroUsdcSchema,
  amountOutUnits: z.number().nonnegative().optional(),
  timestampIso: IsoTimestampSchema,
  regimeAtExecution: MarketRegimeSchema.optional(),
  regimeChanged: z.boolean().optional(),
  reason: z.string().max(280).optional(),
  txSignature: SolanaSignatureSchema.optional(),
});
export type SwapRecord = z.infer<typeof SwapRecordSchema>;

export const ComplianceFindingCodeSchema = z.enum([
  "IMMEDIATE_REVERSE_SWAP",
  "PING_PONG_MICRO_LOOP",
  "CIRCULAR_TRANSFER_RING",
  "HISTORICAL_REVERSAL",
  "SELF_TRANSFER",
  "DUPLICATE_ACE_PROMPT",
  "BURST_ACTIVITY_ANOMALY",
  "TRIAL_CREDITS_ONLY",
]);
export type ComplianceFindingCode = z.infer<typeof ComplianceFindingCodeSchema>;

export const ComplianceSeveritySchema = z.enum([
  "info",
  "warning",
  "violation",
]);
export type ComplianceSeverity = z.infer<typeof ComplianceSeveritySchema>;

export const ComplianceFindingSchema = z.object({
  code: ComplianceFindingCodeSchema,
  severity: ComplianceSeveritySchema,
  title: z.string().min(1),
  description: z.string().min(1),
  relatedIds: z.array(z.string()),
  recommendation: z.string().min(1),
});
export type ComplianceFinding = z.infer<typeof ComplianceFindingSchema>;

export const ComplianceStatusSchema = z.enum(["clean", "warning", "violation"]);
export type ComplianceStatus = z.infer<typeof ComplianceStatusSchema>;

export const ComplianceAuditReportSchema = z.object({
  status: ComplianceStatusSchema,
  score: z.number().int().min(0).max(100),
  checkedSwaps: z.number().int().nonnegative(),
  checkedRoutes: z.number().int().nonnegative(),
  checkedAceReceipts: z.number().int().nonnegative(),
  findings: z.array(ComplianceFindingSchema),
  auditedAtIso: IsoTimestampSchema,
  summary: z.string(),
});
export type ComplianceAuditReport = z.infer<typeof ComplianceAuditReportSchema>;

// ============================================================================
// 5. 18-Day Deterministic Treasury & Fee Simulator
// ============================================================================

export const SimulationScenarioSchema = z.enum([
  "sideways",
  "sol_rally",
  "sol_pullback",
  "volatile",
]);
export type SimulationScenario = z.infer<typeof SimulationScenarioSchema>;

export const SimulationInputSchema = z.object({
  totalCapitalMicroUsdc: MicroUsdcSchema.min(1_000_000)
    .max(100_000_000_000)
    .default(30_000_000),
  regime: MarketRegimeSchema.default("balanced"),
  scenario: SimulationScenarioSchema.default("sideways"),
  days: z.number().int().min(1).max(90).default(CHALLENGE_DURATION_DAYS),
  startDateIso: IsoTimestampSchema.default(CHALLENGE_START_ISO),
  initialSolPriceUsd: z.number().finite().positive().max(100_000).default(180),
  kaminoApyBps: BasisPointsSchema.default(780),
  swapFeeBps: BasisPointsSchema.default(25),
  dcaFrequencyDays: z.number().int().min(1).max(30).default(2),
  routeFrequencyDays: z.number().int().min(1).max(30).default(3),
  plannedAcePaidRequests: z.number().int().min(0).max(50).default(6),
  aceCostPerRequestMicroUsdc: MicroUsdcSchema.default(100_000),
  solPriorityFeeLamportsPerTx: LamportsSchema.default(10_000),
});
export type SimulationInput = z.infer<typeof SimulationInputSchema>;
export type SimulationInputParams = z.input<typeof SimulationInputSchema>;

export const SimulationDayPointSchema = z.object({
  day: z.number().int().min(1),
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  solPriceUsd: z.number().finite().positive(),
  kaminoPrincipalMicroUsdc: MicroUsdcSchema,
  kaminoYieldDailyMicroUsdc: MicroUsdcSchema,
  kaminoYieldCumulativeMicroUsdc: MicroUsdcSchema,
  dcaSpentCumulativeMicroUsdc: MicroUsdcSchema,
  dcaSolAcquiredLamports: LamportsSchema,
  dcaSolValueMicroUsdc: MicroUsdcSchema,
  gasReserveLamports: LamportsSchema,
  gasReserveValueMicroUsdc: MicroUsdcSchema,
  routingReserveRemainingMicroUsdc: MicroUsdcSchema,
  routedSinkBalanceMicroUsdc: MicroUsdcSchema,
  cumulativeUniqueRoutedMicroUsdc: MicroUsdcSchema,
  completedRoutesCumulative: z.number().int().nonnegative(),
  acePaidRequestsCumulative: z.number().int().nonnegative(),
  swapFeesCumulativeMicroUsdc: MicroUsdcSchema,
  gasFeesCumulativeLamports: LamportsSchema,
  gasFeesCumulativeMicroUsdc: MicroUsdcSchema,
  totalFeeDragMicroUsdc: MicroUsdcSchema,
  netPortfolioValueMicroUsdc: MicroUsdcSchema,
  netPnlMicroUsdc: SignedMicroUsdcSchema,
  drawdownFromPeakBps: BasisPointsSchema,
  arenaActivityProxyScore: z.number().int().min(0).max(100),
  events: z.array(z.string()),
});
export type SimulationDayPoint = z.infer<typeof SimulationDayPointSchema>;

export const SimulationSummarySchema = z.object({
  initialCapitalMicroUsdc: MicroUsdcSchema,
  finalPortfolioValueMicroUsdc: MicroUsdcSchema,
  netPnlMicroUsdc: SignedMicroUsdcSchema,
  netPnlBps: z.number().int(),
  totalKaminoYieldMicroUsdc: MicroUsdcSchema,
  totalDcaSolLamports: LamportsSchema,
  finalSolPriceUsd: z.number().finite().positive(),
  totalSwapFeesMicroUsdc: MicroUsdcSchema,
  totalGasFeesLamports: LamportsSchema,
  totalGasFeesMicroUsdc: MicroUsdcSchema,
  totalFeeDragMicroUsdc: MicroUsdcSchema,
  feeDragBps: BasisPointsSchema,
  totalUniqueRoutedMicroUsdc: MicroUsdcSchema,
  totalCompletedRoutes: z.number().int().nonnegative(),
  totalAcePaidRequests: z.number().int().nonnegative(),
  estimatedAceCreditsUsdMicro: MicroUsdcSchema,
  maxDrawdownBps: BasisPointsSchema,
  peakPortfolioValueMicroUsdc: MicroUsdcSchema,
  finalArenaActivityProxyScore: z.number().int().min(0).max(100),
  arenaProxyDisclaimer: z.string(),
  meetsBountyCapitalMinimum: z.boolean(),
  meetsAcePaidMinimum: z.boolean(),
  meetsMultiHopperMinimum: z.boolean(),
});
export type SimulationSummary = z.infer<typeof SimulationSummarySchema>;

export const SimulationResultSchema = z.object({
  input: SimulationInputSchema,
  allocation: AllocationPlanSchema,
  series: z.array(SimulationDayPointSchema),
  summary: SimulationSummarySchema,
  deterministicSeed: z.string().min(1),
});
export type SimulationResult = z.infer<typeof SimulationResultSchema>;

// ============================================================================
// 6. Ace Data Cloud Paid Briefing Pipeline
// ============================================================================

export const AceServiceTypeSchema = z.enum([
  "serp_search",
  "serp_news",
  "image_gen",
  "voice_audio",
  "video_gen",
  "platform_audit",
]);
export type AceServiceType = z.infer<typeof AceServiceTypeSchema>;

export const AceFundingSourceSchema = z.enum(["paid_credits", "free_trial"]);
export type AceFundingSource = z.infer<typeof AceFundingSourceSchema>;

export const AceReceiptStatusSchema = z.enum([
  "success",
  "pending",
  "failed",
  "dry_run",
]);
export type AceReceiptStatus = z.infer<typeof AceReceiptStatusSchema>;

export const AceRequestReceiptSchema = z.object({
  id: z.string().min(1).max(128),
  stepIndex: z.number().int().min(1),
  service: AceServiceTypeSchema,
  mcpServerUrl: HttpsUrlSchema,
  toolName: z.string().min(1).max(128),
  promptSummary: z.string().min(1).max(1_000),
  fundingSource: AceFundingSourceSchema,
  creditsCharged: z.number().finite().nonnegative(),
  status: AceReceiptStatusSchema,
  requestId: z.string().max(128).optional(),
  timestampIso: IsoTimestampSchema,
  outputSummary: z.string().max(2_000).optional(),
  isDemo: z.boolean().optional(),
});
export type AceRequestReceipt = z.infer<typeof AceRequestReceiptSchema>;

export const AceBriefingStepSchema = z.object({
  stepIndex: z.number().int().min(1),
  id: z.string().min(1).max(128),
  title: z.string().min(1).max(160),
  service: AceServiceTypeSchema,
  mcpServerUrl: HttpsUrlSchema,
  alternateMcpServerUrl: HttpsUrlSchema.optional(),
  toolName: z.string().min(1).max(128),
  promptTemplate: z.string().min(1),
  expectedArtifact: z.string().min(1),
  estimatedCredits: z.number().finite().nonnegative(),
  requiredForQualification: z.boolean(),
  purpose: z.string().min(1),
  note: z.string().optional(),
});
export type AceBriefingStep = z.infer<typeof AceBriefingStepSchema>;

export const AceQualificationResultSchema = z.object({
  qualified: z.boolean(),
  requiredPaidCount: z.number().int().min(1),
  qualifyingPaidCount: z.number().int().nonnegative(),
  totalReceipts: z.number().int().nonnegative(),
  excludedFreeTrialCount: z.number().int().nonnegative(),
  excludedNonSuccessCount: z.number().int().nonnegative(),
  excludedDuplicatePromptCount: z.number().int().nonnegative(),
  totalPaidCreditsCharged: z.number().finite().nonnegative(),
  qualifyingReceiptIds: z.array(z.string()),
  duplicateReceiptIds: z.array(z.string()),
  distinctServicesUsed: z.array(AceServiceTypeSchema),
  reasons: z.array(z.string()),
});
export type AceQualificationResult = z.infer<
  typeof AceQualificationResultSchema
>;

export const AceBriefingRunRequestSchema = z.object({
  mode: z.enum(["dry_run", "live"]).default("dry_run"),
  stepIds: z.array(z.string().min(1).max(128)).max(10).optional(),
  confirmPaidSpend: z.boolean().default(false),
  marketContext: z.string().max(500).optional(),
  regime: MarketRegimeSchema.optional(),
  capitalUsdc: z.number().finite().positive().max(1_000_000).optional(),
});
export type AceBriefingRunRequest = z.infer<typeof AceBriefingRunRequestSchema>;
export type AceBriefingRunRequestInput = z.input<
  typeof AceBriefingRunRequestSchema
>;

export const AceBriefingRunResponseSchema = z.object({
  mode: z.enum(["dry_run", "live"]),
  liveTokenConfigured: z.boolean(),
  executedAtIso: IsoTimestampSchema,
  receipts: z.array(AceRequestReceiptSchema),
  qualification: AceQualificationResultSchema,
  derivedSentimentScore: z.number().int().min(-100).max(100),
  recommendedRegime: MarketRegimeSchema,
  warnings: z.array(z.string()),
});
export type AceBriefingRunResponse = z.infer<
  typeof AceBriefingRunResponseSchema
>;

// ============================================================================
// 7. Live Read-Only Solana Mainnet Verification
// ============================================================================

export const WalletVerificationRequestSchema = z.object({
  walletAddress: SolanaPubkeySchema,
  solPriceUsd: z.number().finite().positive().max(100_000).default(180),
});
export type WalletVerificationRequest = z.infer<
  typeof WalletVerificationRequestSchema
>;
export type WalletVerificationRequestInput = z.input<
  typeof WalletVerificationRequestSchema
>;

export const WalletVerificationResultSchema = z.object({
  walletAddress: SolanaPubkeySchema,
  mode: DataModeSchema,
  rpcEndpointLabel: z.string().min(1),
  verifiedAtIso: IsoTimestampSchema,
  slot: z.number().int().nonnegative().optional(),
  solBalanceLamports: LamportsSchema,
  solBalanceFormatted: z.string(),
  usdcBalanceMicroUsdc: MicroUsdcSchema,
  usdcBalanceFormatted: z.string(),
  usdcMint: z.string().min(1),
  solPriceUsdUsed: z.number().finite().positive(),
  solValueMicroUsdc: MicroUsdcSchema,
  totalValueMicroUsdc: MicroUsdcSchema,
  meetsMinimumCapital: z.boolean(),
  minimumCapitalMicroUsdc: MicroUsdcSchema,
  explorerUrl: HttpsUrlSchema,
  error: z.string().optional(),
});
export type WalletVerificationResult = z.infer<
  typeof WalletVerificationResultSchema
>;

export const TxVerificationRequestSchema = z.object({
  signatures: z
    .array(SolanaSignatureSchema)
    .min(1, "Provide at least one transaction signature")
    .max(
      MAX_TX_VERIFY_BATCH,
      `Maximum ${MAX_TX_VERIFY_BATCH} signatures per batch`
    ),
  expectedAgentWallet: SolanaPubkeySchema.optional(),
  labelBySignature: z.record(z.string(), z.string().max(64)).optional(),
});
export type TxVerificationRequest = z.infer<typeof TxVerificationRequestSchema>;

export const VerifiedTxRecordSchema = z.object({
  signature: SolanaSignatureSchema,
  found: z.boolean(),
  finalized: z.boolean(),
  succeeded: z.boolean(),
  errSummary: z.string().optional(),
  slot: z.number().int().nonnegative().optional(),
  blockTime: z.number().int().nonnegative().optional(),
  blockTimeIso: IsoTimestampSchema.optional(),
  withinChallengeWindow: z.boolean(),
  feeLamports: LamportsSchema,
  feePayer: z.string().optional(),
  matchesAgentWallet: z.boolean().optional(),
  signerAddresses: z.array(z.string()),
  programIds: z.array(z.string()),
  label: z.string().optional(),
  explorerUrl: HttpsUrlSchema,
});
export type VerifiedTxRecord = z.infer<typeof VerifiedTxRecordSchema>;

export const TxVerificationResultSchema = z.object({
  mode: DataModeSchema,
  rpcEndpointLabel: z.string().min(1),
  verifiedAtIso: IsoTimestampSchema,
  expectedAgentWallet: SolanaPubkeySchema.optional(),
  totalRequested: z.number().int().nonnegative(),
  foundCount: z.number().int().nonnegative(),
  succeededCount: z.number().int().nonnegative(),
  inWindowCount: z.number().int().nonnegative(),
  agentMatchedCount: z.number().int().nonnegative(),
  totalFeeLamports: LamportsSchema,
  records: z.array(VerifiedTxRecordSchema),
  warnings: z.array(z.string()),
});
export type TxVerificationResult = z.infer<typeof TxVerificationResultSchema>;

// ============================================================================
// 8. Social Posts, Track Readiness & Evidence Bundle Exporter
// ============================================================================

export const SocialPostRecordSchema = z.object({
  id: z.string().min(1).max(128),
  url: z.union([z.literal(""), HttpsUrlSchema]).default(""),
  track: z.union([TrackIdSchema, z.literal("all")]),
  content: z.string().min(1).max(4_000),
  postedAtIso: IsoTimestampSchema.optional(),
  detectedHandles: z.array(z.string()).optional(),
  characterCount: z.number().int().nonnegative().optional(),
  isDemo: z.boolean().optional(),
});
export type SocialPostRecord = z.infer<typeof SocialPostRecordSchema>;
export type SocialPostRecordInput = z.input<typeof SocialPostRecordSchema>;

export const ReadinessCheckItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  passed: z.boolean(),
  required: z.boolean(),
  detail: z.string(),
});
export type ReadinessCheckItem = z.infer<typeof ReadinessCheckItemSchema>;

export const TrackReadinessSchema = z.object({
  track: TrackIdSchema,
  name: z.string().min(1),
  prizePoolLabel: z.string().min(1),
  targetCategory: z.string().min(1),
  status: z.enum(["ready", "partial", "missing"]),
  score: z.number().int().min(0).max(100),
  requiredHandles: z.array(z.string()),
  matchedHandles: z.array(z.string()),
  missingHandles: z.array(z.string()),
  checks: z.array(ReadinessCheckItemSchema),
  notes: z.string().optional(),
});
export type TrackReadiness = z.infer<typeof TrackReadinessSchema>;

export const EvidenceBundleInputSchema = z.object({
  projectName: z.string().min(1).max(120).default("AegisFlow"),
  agentName: z.string().min(1).max(120).default("AegisFlow Commander"),
  mode: DataModeSchema.default("demo"),
  repoUrl: z.union([z.literal(""), HttpsUrlSchema]).optional(),
  liveAppUrl: z.union([z.literal(""), HttpsUrlSchema]).optional(),
  steveArenaUrl: z.union([z.literal(""), HttpsUrlSchema]).optional(),
  wallet: WalletVerificationResultSchema.optional(),
  agentWalletAddress: z.union([z.literal(""), SolanaPubkeySchema]).optional(),
  policy: MandatePolicySchema,
  dagRoutes: z.array(DagRouteEdgeSchema).default([]),
  historicalDagRoutes: z.array(DagRouteEdgeSchema).default([]),
  swaps: z.array(SwapRecordSchema).default([]),
  verifiedTransactions: z.array(VerifiedTxRecordSchema).default([]),
  aceReceipts: z.array(AceRequestReceiptSchema).default([]),
  socialPosts: z.array(SocialPostRecordSchema).default([]),
  simulationSummary: SimulationSummarySchema.optional(),
  notes: z.string().max(4_000).optional(),
  generatedAtIso: IsoTimestampSchema.optional(),
});
export type EvidenceBundleInput = z.infer<typeof EvidenceBundleInputSchema>;
export type EvidenceBundleInputParams = z.input<
  typeof EvidenceBundleInputSchema
>;

export const EvidenceExportResultSchema = z.object({
  schemaVersion: z.string().min(1),
  generatedAtIso: IsoTimestampSchema,
  mode: DataModeSchema,
  isDemoData: z.boolean(),
  overallReadinessScore: z.number().int().min(0).max(100),
  tracks: z.array(TrackReadinessSchema),
  dagValidation: DagValidationResultSchema,
  complianceAudit: ComplianceAuditReportSchema,
  aceQualification: AceQualificationResultSchema,
  submissionMarkdown: z.string(),
  bundleJson: z.string(),
  warnings: z.array(z.string()),
});
export type EvidenceExportResult = z.infer<typeof EvidenceExportResultSchema>;
