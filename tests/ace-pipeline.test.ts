import { describe, expect, it, vi } from "vitest";
import {
  ACE_BRIEFING_STEPS,
  evaluateAceQualification,
  runAceBriefingStep,
} from "../src/lib/ace/pipeline";
import { DEMO_ACE_RECEIPTS } from "../src/lib/presets";
import {
  ACE_MCP_ENDPOINTS,
  AceBriefingRunResponseSchema,
  type AceRequestReceipt,
} from "../src/lib/types";

function makeReceipt(
  idx: number,
  overrides: Partial<AceRequestReceipt> = {}
): AceRequestReceipt {
  return {
    id: `r-${idx}`,
    stepIndex: idx,
    service: "serp_search",
    mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
    toolName: "serp_google_search",
    promptSummary: `Distinct Solana treasury research prompt number ${idx}`,
    fundingSource: "paid_credits",
    creditsCharged: 0.05,
    status: "success",
    timestampIso: "2026-12-10T12:00:00Z",
    ...overrides,
  };
}

describe("ace/pipeline.ACE_BRIEFING_STEPS", () => {
  it("defines 6 required paid steps + 1 optional platform audit using Ace HTTPS MCP endpoints", () => {
    const required = ACE_BRIEFING_STEPS.filter((s) => s.requiredForQualification);
    const optional = ACE_BRIEFING_STEPS.filter((s) => !s.requiredForQualification);
    expect(required).toHaveLength(6);
    expect(optional).toHaveLength(1);
    expect(optional[0].service).toBe("platform_audit");

    const allowedUrls = new Set<string>(Object.values(ACE_MCP_ENDPOINTS));
    for (const step of ACE_BRIEFING_STEPS) {
      expect(step.mcpServerUrl.startsWith("https://")).toBe(true);
      expect(allowedUrls.has(step.mcpServerUrl)).toBe(true);
    }
  });
});

describe("ace/pipeline.evaluateAceQualification", () => {
  it("qualifies with >= 5 distinct successful paid requests", () => {
    const res = evaluateAceQualification(DEMO_ACE_RECEIPTS);
    expect(res.qualified).toBe(true);
    expect(res.qualifyingPaidCount).toBe(6);
    expect(res.excludedFreeTrialCount).toBe(0);
    expect(res.excludedNonSuccessCount).toBe(0);
    expect(res.excludedDuplicatePromptCount).toBe(0);
    expect(res.distinctServicesUsed.length).toBeGreaterThanOrEqual(4);
  });

  it("strictly excludes free_trial, failed, pending, dry_run, and duplicate normalized prompts", () => {
    const receipts: AceRequestReceipt[] = [
      makeReceipt(1),
      makeReceipt(2),
      makeReceipt(3),
      makeReceipt(4),
      // Duplicate of #1 differing only in casing & punctuation
      makeReceipt(5, {
        promptSummary: "  DISTINCT solana treasury research prompt number 1!! ",
      }),
      // Free trial success — must NOT count!
      makeReceipt(6, { fundingSource: "free_trial" }),
      makeReceipt(7, { fundingSource: "free_trial" }),
      // Non-success statuses — must NOT count!
      makeReceipt(8, { status: "failed" }),
      makeReceipt(9, { status: "dry_run" }),
      makeReceipt(10, { status: "pending" }),
    ];

    const res = evaluateAceQualification(receipts);
    expect(res.qualified).toBe(false);
    expect(res.qualifyingPaidCount).toBe(4);
    expect(res.excludedDuplicatePromptCount).toBe(1);
    expect(res.duplicateReceiptIds).toEqual(["r-5"]);
    expect(res.excludedFreeTrialCount).toBe(2);
    expect(res.excludedNonSuccessCount).toBe(3);

    // Exact partition invariant
    expect(
      res.qualifyingPaidCount +
        res.excludedDuplicatePromptCount +
        res.excludedFreeTrialCount +
        res.excludedNonSuccessCount
    ).toBe(receipts.length);

    // Adding a 5th distinct paid success crosses threshold
    const passRes = evaluateAceQualification([...receipts, makeReceipt(11)]);
    expect(passRes.qualified).toBe(true);
    expect(passRes.qualifyingPaidCount).toBe(5);
  });
});

describe("ace/pipeline.runAceBriefingStep", () => {
  it("runs dry_run by default without making any network calls", async () => {
    const mockFetch = vi.fn();
    const res = await runAceBriefingStep(
      { regime: "balanced", capitalUsdc: 30 },
      { fetchImpl: mockFetch as unknown as typeof fetch }
    );

    expect(mockFetch).not.toHaveBeenCalled();
    expect(AceBriefingRunResponseSchema.safeParse(res).success).toBe(true);
    expect(res.mode).toBe("dry_run");
    expect(res.receipts).toHaveLength(6);
    expect(res.receipts.every((r) => r.status === "dry_run")).toBe(true);
    expect(res.qualification.qualified).toBe(false);
    expect(res.qualification.qualifyingPaidCount).toBe(0);
  });

  it("refuses live mode when confirmPaidSpend is false or apiToken is missing", async () => {
    const mockFetch = vi.fn();

    await expect(
      runAceBriefingStep(
        { mode: "live", confirmPaidSpend: false },
        {
          apiToken: "secret-ace-token-xyz",
          fetchImpl: mockFetch as unknown as typeof fetch,
        }
      )
    ).rejects.toThrow(/confirmPaidSpend/i);

    await expect(
      runAceBriefingStep(
        { mode: "live", confirmPaidSpend: true },
        { fetchImpl: mockFetch as unknown as typeof fetch }
      )
    ).rejects.toThrow(/ACEDATACLOUD_API_TOKEN/i);

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("executes live JSON-RPC MCP call with mocked fetch and never leaks apiToken", async () => {
    const secretToken = "ace_live_SUPER_SECRET_DO_NOT_LEAK_9988";
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe(`Bearer ${secretToken}`);
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: {
            requestId: "ace-live-001",
            creditsCharged: 0.05,
            content: [{ type: "text", text: "Solana TVL rising; Kamino stable." }],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const res = await runAceBriefingStep(
      {
        mode: "live",
        confirmPaidSpend: true,
        stepIds: ["step-1-macro-serp"],
        marketContext: "Solana ecosystem rally with inflow",
      },
      {
        apiToken: secretToken,
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(res.mode).toBe("live");
    expect(res.liveTokenConfigured).toBe(true);
    expect(res.receipts[0].status).toBe("success");
    expect(res.receipts[0].requestId).toBe("ace-live-001");
    expect(JSON.stringify(res)).not.toContain(secretToken);
  });

  it("redacts apiToken if an upstream error echoes it back", async () => {
    const secretToken = "ace_live_LEAK_TEST_TOKEN_777";
    const mockFetch = vi.fn(async () => {
      throw new Error(`Upstream rejected bearer ${secretToken}`);
    });

    const res = await runAceBriefingStep(
      {
        mode: "live",
        confirmPaidSpend: true,
        stepIds: ["step-1-macro-serp"],
      },
      {
        apiToken: secretToken,
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(res.receipts[0].status).toBe("failed");
    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain(secretToken);
    expect(serialized).toContain("[REDACTED]");
  });
});
