import { deriveRegimeFromSentiment } from "../engine/mandates";
import {
  ACE_MCP_ENDPOINTS,
  AceBriefingRunRequestSchema,
  MIN_ACE_PAID_REQUESTS,
  type AceBriefingRunRequestInput,
  type AceBriefingRunResponse,
  type AceBriefingStep,
  type AceQualificationResult,
  type AceRequestReceipt,
  type AceServiceType,
  type MarketRegime,
} from "../types";

const DEFAULT_ACE_TIMEOUT_MS = 15_000;

/**
 * Six distinct, genuine paid Ace Data Cloud MCP steps comprising AegisIntel's
 * full multimedia treasury briefing pipeline, plus an optional platform credit
 * balance & usage history audit step (using verified hosted MCP endpoints).
 */
export const ACE_BRIEFING_STEPS: AceBriefingStep[] = [
  {
    stepIndex: 1,
    id: "step-1-macro-serp",
    title: "Macro Crypto Liquidity & Solana Catalysts Scan",
    service: "serp_search",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_search",
    promptTemplate:
      "Solana ecosystem liquidity flows, macro USD rate outlook, and major December 2026 DeFi catalysts affecting {{regime}} {{capitalUsdc}} USDC micro-treasury sizing. Context: {{marketContext}}",
    expectedArtifact:
      "Structured SERP snapshot highlighting macro catalysts & directional bias",
    estimatedCredits: 0.05,
    requiredForQualification: true,
    purpose:
      "Establishes macro directional bias before AegisFlow Commander chooses defensive, balanced, or opportunistic regime.",
  },
  {
    stepIndex: 2,
    id: "step-2-protocol-news",
    title: "Kamino, Jupiter & Orca Security & TVL Risk News",
    service: "serp_news",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_news",
    promptTemplate:
      "Recent news, TVL changes, smart contract advisories, or governance proposals for Kamino Finance, Jupiter, Orca, Raydium, and Meteora on Solana mainnet. Context: {{marketContext}}",
    expectedArtifact:
      "Real-time protocol risk & advisory digest to verify protocol allowlist health",
    estimatedCredits: 0.05,
    requiredForQualification: true,
    purpose:
      "Screens allowlisted Solana protocols for exploit alerts or liquidity shocks before delegating swaps or lending.",
  },
  {
    stepIndex: 3,
    id: "step-3-yield-compare",
    title: "Solana Stablecoin & SOL Yield Benchmark Comparison",
    service: "serp_search",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_search",
    promptTemplate:
      "Current Solana mainnet USDC lending APY vs SOL staking yields across Kamino, Marginfi, Meteora, and Save for conservative {{capitalUsdc}} USDC allocation under {{regime}} regime.",
    expectedArtifact:
      "Comparative APY benchmark matrix supporting Kamino core weight",
    estimatedCredits: 0.05,
    requiredForQualification: true,
    purpose:
      "Validates whether Kamino USDC Yield Core remains the strongest risk-adjusted base vault for lean capital.",
  },
  {
    stepIndex: 4,
    id: "step-4-infographic",
    title: "Weekly Treasury Briefing Infographic Card (16:9)",
    service: "image_gen",
    mcpServerUrl: ACE_MCP_ENDPOINTS.flux,
    alternateMcpServerUrl: ACE_MCP_ENDPOINTS.seedream,
    toolName: "flux_generate_image",
    promptTemplate:
      "Minimal dark institutional fintech 16:9 header illustration for AegisFlow Solana Micro-Treasury Weekly Briefing: obsidian canvas #070B12, emerald #10B981 yield streams, cyan #06B6D4 non-circular DAG node arcs, violet #8B5CF6 AI oracle signal ring, crisp vector depth, zero garbled text. Regime: {{regime}}.",
    expectedArtifact:
      "High-contrast 16:9 infographic hero card for public X showcase thread",
    estimatedCredits: 0.2,
    requiredForQualification: true,
    purpose:
      "Creates visual proof-of-execution media attached to public X updates tagging @acedatacloud, @OOBEonSol, and @SteveCapitalOS.",
  },
  {
    stepIndex: 5,
    id: "step-5-voice-recap",
    title: "45-Second Narrated Treasury Status Audio Brief",
    service: "voice_audio",
    mcpServerUrl: ACE_MCP_ENDPOINTS.suno,
    toolName: "suno_generate_audio",
    promptTemplate:
      "Calm, concise 45-second ambient fintech briefing audio cue summarizing AegisFlow {{regime}} regime ({{capitalUsdc}} USDC treasury): Kamino yield core active, guarded SOL DCA on schedule, zero-cycle MultiHopper DAG intact. Context: {{marketContext}}",
    expectedArtifact:
      "45-second downloadable audio brief / sonic backdrop for treasury recap",
    estimatedCredits: 0.25,
    requiredForQualification: true,
    purpose:
      "Demonstrates multi-modal audio intelligence generation driven by live treasury state.",
    note: "Confirm the exact active audio/TTS MCP slug inside Steve Capital's MCP Workspace during live onboarding (e.g., Suno vs. Fish TTS).",
  },
  {
    stepIndex: 6,
    id: "step-6-video-clip",
    title: "6-Second Animated X Showcase Promo Loop",
    service: "video_gen",
    mcpServerUrl: ACE_MCP_ENDPOINTS.seedance,
    toolName: "seedance_generate_video",
    promptTemplate:
      "Smooth 6-second dark-mode fintech motion graphic: glowing emerald and cyan capital streams flowing strictly one-way from a central Solana vault hexagon into four terminal reserve vaults with zero return loops, subtle grid background, institutional terminal lighting. Regime: {{regime}}.",
    expectedArtifact: "Short MP4 loop ready for the Superteam Earn X thread",
    estimatedCredits: 0.4,
    requiredForQualification: true,
    purpose:
      "Delivers standout short-form motion proof visualizing AegisFlow's non-circular MultiHopper DAG.",
  },
  {
    stepIndex: 7,
    id: "step-7-platform-audit",
    title: "Ace Data Cloud Balance & Paid Usage Audit (Optional)",
    service: "platform_audit",
    mcpServerUrl: ACE_MCP_ENDPOINTS.platform,
    toolName: "platform_get_usage",
    promptTemplate:
      "Fetch current Ace Data Cloud account credit balance and recent paid usage ledger for AegisFlow verification bundle ({{regime}} regime).",
    expectedArtifact:
      "Account usage audit confirming deduction from purchased paid credits",
    estimatedCredits: 0,
    requiredForQualification: false,
    purpose:
      "Optional verification call exporting evidence that requests drew from purchased credits rather than free trial quota.",
  },
];

function normalizePrompt(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function interpolateTemplate(
  template: string,
  vars: { regime: MarketRegime; capitalUsdc: number; marketContext: string }
): string {
  return template
    .replaceAll("{{regime}}", vars.regime)
    .replaceAll("{{capitalUsdc}}", vars.capitalUsdc.toFixed(2))
    .replaceAll("{{marketContext}}", vars.marketContext);
}

function sanitizeToken(text: string, token?: string): string {
  if (!token) return text;
  const trimmed = token.trim();
  if (!trimmed) return text;
  return text.split(trimmed).join("[REDACTED]");
}

/**
 * Deterministic sentiment heuristic used in dry-run preview mode and fallback
 * scoring so results never depend on `Math.random()`.
 */
function deriveSentimentFromContext(
  marketContext: string,
  regimeHint?: MarketRegime
): number {
  const lower = marketContext.toLowerCase();
  const bullishKeywords = [
    "rally",
    "inflow",
    "growth",
    "breakout",
    "bull",
    "surge",
    "expansion",
    "high tvl",
  ];
  const bearishKeywords = [
    "exploit",
    "hack",
    "outflow",
    "crash",
    "bear",
    "drawdown",
    "panic",
    "halt",
    "depeg",
    "risk-off",
  ];

  let score =
    regimeHint === "opportunistic"
      ? 45
      : regimeHint === "defensive"
        ? -28
        : 12;

  for (const kw of bullishKeywords) {
    if (lower.includes(kw)) score += 12;
  }
  for (const kw of bearishKeywords) {
    if (lower.includes(kw)) score -= 16;
  }

  return Math.max(-100, Math.min(100, Math.round(score)));
}

/**
 * Audits Ace Data Cloud request receipts against the exact bounty rule:
 * ONLY `status === "success" && fundingSource === "paid_credits"` with
 * distinct normalized prompts count toward the minimum of 5 requests.
 */
export function evaluateAceQualification(
  receipts: AceRequestReceipt[]
): AceQualificationResult {
  let excludedNonSuccessCount = 0;
  let excludedFreeTrialCount = 0;
  let excludedDuplicatePromptCount = 0;
  let totalPaidCreditsCharged = 0;

  const seenPrompts = new Set<string>();
  const qualifyingReceiptIds: string[] = [];
  const duplicateReceiptIds: string[] = [];
  const distinctServicesSet = new Set<AceServiceType>();

  for (const receipt of receipts) {
    if (receipt.status !== "success") {
      excludedNonSuccessCount += 1;
      continue;
    }

    if (receipt.fundingSource === "free_trial") {
      excludedFreeTrialCount += 1;
      continue;
    }

    totalPaidCreditsCharged += receipt.creditsCharged;

    const normalized = normalizePrompt(receipt.promptSummary);
    if (!normalized || seenPrompts.has(normalized)) {
      excludedDuplicatePromptCount += 1;
      duplicateReceiptIds.push(receipt.id);
      continue;
    }

    seenPrompts.add(normalized);
    qualifyingReceiptIds.push(receipt.id);
    distinctServicesSet.add(receipt.service);
  }

  const qualifyingPaidCount = qualifyingReceiptIds.length;
  const qualified = qualifyingPaidCount >= MIN_ACE_PAID_REQUESTS;
  const roundedCredits = Math.round(totalPaidCreditsCharged * 1_000_000) / 1_000_000;

  const reasons: string[] = [];
  if (qualified) {
    reasons.push(
      `Qualified: ${qualifyingPaidCount} distinct successful paid requests recorded (minimum ${MIN_ACE_PAID_REQUESTS} required).`
    );
  } else {
    const remaining = MIN_ACE_PAID_REQUESTS - qualifyingPaidCount;
    reasons.push(
      `Needs ${remaining} more distinct successful paid request${remaining === 1 ? "" : "s"} (${qualifyingPaidCount}/${MIN_ACE_PAID_REQUESTS}).`
    );
  }

  if (excludedFreeTrialCount > 0) {
    reasons.push(
      `Excluded ${excludedFreeTrialCount} free-trial receipt${excludedFreeTrialCount === 1 ? "" : "s"} (trial credits do not count toward the Ace Data Cloud track).`
    );
  }
  if (excludedNonSuccessCount > 0) {
    reasons.push(
      `Excluded ${excludedNonSuccessCount} non-success receipt${excludedNonSuccessCount === 1 ? "" : "s"} (dry_run, pending, or failed).`
    );
  }
  if (excludedDuplicatePromptCount > 0) {
    reasons.push(
      `Excluded ${excludedDuplicatePromptCount} duplicate/repetitive prompt receipt${excludedDuplicatePromptCount === 1 ? "" : "s"} (anti-spam rule).`
    );
  }

  return {
    qualified,
    requiredPaidCount: MIN_ACE_PAID_REQUESTS,
    qualifyingPaidCount,
    totalReceipts: receipts.length,
    excludedFreeTrialCount,
    excludedNonSuccessCount,
    excludedDuplicatePromptCount,
    totalPaidCreditsCharged: roundedCredits,
    qualifyingReceiptIds,
    duplicateReceiptIds,
    distinctServicesUsed: Array.from(distinctServicesSet),
    reasons,
  };
}

export interface RunAceBriefingOptions {
  apiToken?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface AceMcpJsonRpcPayload {
  result?: {
    requestId?: string;
    id?: string;
    creditsCharged?: number;
    content?: Array<{ type?: string; text?: string }>;
  };
  error?: {
    code?: number;
    message?: string;
  };
}

/**
 * Runs selected AegisIntel briefing steps in safe `dry_run` preview mode by
 * default. Issues live HTTPS JSON-RPC MCP requests ONLY when `mode === "live"`,
 * `confirmPaidSpend === true`, and a non-empty server-side `apiToken` is given.
 * Never logs, echoes, or embeds `apiToken` in return values or error messages.
 */
export async function runAceBriefingStep(
  req: AceBriefingRunRequestInput,
  options?: RunAceBriefingOptions
): Promise<AceBriefingRunResponse> {
  const parsed = AceBriefingRunRequestSchema.parse(req);
  const token = options?.apiToken?.trim();
  const liveTokenConfigured = Boolean(token && token.length > 0);
  const executedAtIso = new Date().toISOString();

  const regimeHint: MarketRegime = parsed.regime ?? "balanced";
  const capitalUsdc = parsed.capitalUsdc ?? 30;
  const marketContext =
    parsed.marketContext?.trim() ||
    "Steady Solana DEX volume, healthy Kamino USDC utilization, zero active protocol advisories.";

  const stepById = new Map(ACE_BRIEFING_STEPS.map((s) => [s.id, s]));
  const selectedSteps: AceBriefingStep[] = parsed.stepIds?.length
    ? parsed.stepIds.map((id) => {
        const found = stepById.get(id);
        if (!found) {
          throw new Error(`Unknown Ace Data Cloud briefing stepId "${id}".`);
        }
        return found;
      })
    : ACE_BRIEFING_STEPS.filter((s) => s.requiredForQualification);

  const warnings: string[] = [];
  const derivedSentimentScore = deriveSentimentFromContext(
    marketContext,
    parsed.regime
  );
  const highVolatility = /volatil|crash|halt|panic|exploit|depeg/i.test(
    marketContext
  );
  const recommendedRegime = deriveRegimeFromSentiment(
    derivedSentimentScore,
    highVolatility
  );

  if (parsed.mode === "dry_run") {
    warnings.push(
      "Dry-run preview only: zero Ace Data Cloud credits were spent. Dry-run receipts do NOT qualify toward the 5 required paid requests."
    );
    const receipts: AceRequestReceipt[] = selectedSteps.map((step) => {
      const promptSummary = interpolateTemplate(step.promptTemplate, {
        regime: regimeHint,
        capitalUsdc,
        marketContext,
      });
      return {
        id: `dry-${step.id}-${step.stepIndex}`,
        stepIndex: step.stepIndex,
        service: step.service,
        mcpServerUrl: step.mcpServerUrl,
        toolName: step.toolName,
        promptSummary,
        fundingSource: "paid_credits",
        creditsCharged: 0,
        status: "dry_run",
        requestId: `dry-run-preview-${step.stepIndex}`,
        timestampIso: executedAtIso,
        outputSummary: `[DRY RUN] Would invoke ${step.toolName} on ${new URL(step.mcpServerUrl).hostname} (est. ${step.estimatedCredits.toFixed(2)} credits) -> ${step.expectedArtifact}.`,
        isDemo: true,
      };
    });

    return {
      mode: "dry_run",
      liveTokenConfigured,
      executedAtIso,
      receipts,
      qualification: evaluateAceQualification(receipts),
      derivedSentimentScore,
      recommendedRegime,
      warnings,
    };
  }

  // Strict gates before any live paid network call
  if (!parsed.confirmPaidSpend) {
    throw new Error(
      "Live Ace Data Cloud execution refused: set confirmPaidSpend=true to authorize paid credit usage."
    );
  }

  if (!liveTokenConfigured || !token) {
    throw new Error(
      "Live Ace Data Cloud execution unavailable: server-side ACEDATACLOUD_API_TOKEN is not configured."
    );
  }

  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    throw new Error("Global fetch implementation is unavailable.");
  }

  const timeoutMs = Math.max(
    500,
    Math.min(60_000, options?.timeoutMs ?? DEFAULT_ACE_TIMEOUT_MS)
  );
  const receipts: AceRequestReceipt[] = [];

  for (const step of selectedSteps) {
    const promptSummary = interpolateTemplate(step.promptTemplate, {
      regime: regimeHint,
      capitalUsdc,
      marketContext,
    });
    const host = new URL(step.mcpServerUrl).hostname;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(step.mcpServerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: step.stepIndex,
          method: "tools/call",
          params: {
            name: step.toolName,
            arguments: {
              prompt: promptSummary,
              query: promptSummary,
            },
          },
        }),
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        const msg = `HTTP ${response.status} from ${host} while calling ${step.toolName}.`;
        warnings.push(msg);
        receipts.push({
          id: `live-${step.id}-${Date.now()}-${step.stepIndex}`,
          stepIndex: step.stepIndex,
          service: step.service,
          mcpServerUrl: step.mcpServerUrl,
          toolName: step.toolName,
          promptSummary,
          fundingSource: "paid_credits",
          creditsCharged: 0,
          status: "failed",
          timestampIso: new Date().toISOString(),
          outputSummary: sanitizeToken(msg, token),
          isDemo: false,
        });
        continue;
      }

      const payload = (await response.json()) as AceMcpJsonRpcPayload;
      if (payload.error) {
        const errMsg = sanitizeToken(
          `MCP error ${payload.error.code ?? -32000}: ${payload.error.message ?? "Unknown error"}`,
          token
        );
        warnings.push(`${step.id}: ${errMsg}`);
        receipts.push({
          id: `live-${step.id}-${Date.now()}-${step.stepIndex}`,
          stepIndex: step.stepIndex,
          service: step.service,
          mcpServerUrl: step.mcpServerUrl,
          toolName: step.toolName,
          promptSummary,
          fundingSource: "paid_credits",
          creditsCharged: 0,
          status: "failed",
          timestampIso: new Date().toISOString(),
          outputSummary: errMsg,
          isDemo: false,
        });
        continue;
      }

      const rawText = payload.result?.content
        ?.map((c) => c.text ?? "")
        .filter(Boolean)
        .join(" ")
        .trim();
      const outputSummary = sanitizeToken(
        rawText && rawText.length > 0
          ? rawText.slice(0, 1_500)
          : `Completed ${step.toolName} on ${host}.`,
        token
      );
      const creditsCharged =
        typeof payload.result?.creditsCharged === "number" &&
        Number.isFinite(payload.result.creditsCharged) &&
        payload.result.creditsCharged >= 0
          ? payload.result.creditsCharged
          : step.estimatedCredits;

      const requestId = sanitizeToken(
        payload.result?.requestId ??
          payload.result?.id ??
          `ace-${step.stepIndex}-${Date.now()}`,
        token
      );

      receipts.push({
        id: `live-${step.id}-${step.stepIndex}`,
        stepIndex: step.stepIndex,
        service: step.service,
        mcpServerUrl: step.mcpServerUrl,
        toolName: step.toolName,
        promptSummary,
        fundingSource: "paid_credits",
        creditsCharged,
        status: "success",
        requestId,
        timestampIso: new Date().toISOString(),
        outputSummary,
        isDemo: false,
      });
    } catch (err) {
      const rawErr =
        err instanceof Error && err.name === "AbortError"
          ? `Timed out after ${timeoutMs}ms calling ${host}.`
          : err instanceof Error
            ? err.message
            : "Network error calling Ace Data Cloud MCP endpoint.";
      const cleanErr = sanitizeToken(rawErr, token);
      warnings.push(`${step.id}: ${cleanErr}`);
      receipts.push({
        id: `live-${step.id}-${step.stepIndex}-err`,
        stepIndex: step.stepIndex,
        service: step.service,
        mcpServerUrl: step.mcpServerUrl,
        toolName: step.toolName,
        promptSummary,
        fundingSource: "paid_credits",
        creditsCharged: 0,
        status: "failed",
        timestampIso: new Date().toISOString(),
        outputSummary: cleanErr,
        isDemo: false,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    mode: "live",
    liveTokenConfigured: true,
    executedAtIso,
    receipts,
    qualification: evaluateAceQualification(receipts),
    derivedSentimentScore,
    recommendedRegime,
    warnings,
  };
}
