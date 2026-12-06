import { describe, expect, it } from "vitest";
import { auditCompliance } from "../src/lib/engine/anti-wash";
import {
  CIRCULAR_DEMO_EDGE,
  DEFAULT_DAG_EDGES,
  DEMO_ACE_RECEIPTS,
  DEMO_SWAP_HISTORY,
  SOL_MINT_MAINNET,
} from "../src/lib/presets";
import {
  ACE_MCP_ENDPOINTS,
  ComplianceAuditReportSchema,
  USDC_MINT_MAINNET,
  type AceRequestReceipt,
  type SwapRecord,
} from "../src/lib/types";

describe("anti-wash.auditCompliance", () => {
  it("reports CLEAN (100/100) on the default non-circular demo activity", () => {
    const report = auditCompliance({
      swaps: DEMO_SWAP_HISTORY,
      routes: DEFAULT_DAG_EDGES,
      aceReceipts: DEMO_ACE_RECEIPTS,
      auditedAtIso: "2026-12-18T18:30:00Z",
    });
    expect(ComplianceAuditReportSchema.safeParse(report).success).toBe(true);
    expect(report.status).toBe("clean");
    expect(report.score).toBe(100);
    expect(report.findings).toHaveLength(0);
  });

  it("flags immediate reverse swaps within cooldown without regime change", () => {
    const swaps: SwapRecord[] = [
      {
        id: "s1",
        protocol: "jupiter",
        inputMint: USDC_MINT_MAINNET,
        outputMint: SOL_MINT_MAINNET,
        amountInMicroUsdc: 2_000_000,
        timestampIso: "2026-12-10T10:00:00Z",
        regimeAtExecution: "balanced",
      },
      {
        id: "s2",
        protocol: "jupiter",
        inputMint: SOL_MINT_MAINNET,
        outputMint: USDC_MINT_MAINNET,
        amountInMicroUsdc: 2_000_000,
        timestampIso: "2026-12-10T10:45:00Z",
        regimeAtExecution: "balanced",
      },
    ];

    const report = auditCompliance({ swaps, reverseSwapCooldownMinutes: 720 });
    expect(report.status).toBe("violation");
    expect(report.score).toBeLessThanOrEqual(69);
    expect(report.findings.some((f) => f.code === "IMMEDIATE_REVERSE_SWAP")).toBe(
      true
    );
  });

  it("allows reverse swap when documented regime change occurred or cooldown elapsed", () => {
    const regimeShiftSwaps: SwapRecord[] = [
      {
        id: "s1",
        protocol: "jupiter",
        inputMint: USDC_MINT_MAINNET,
        outputMint: SOL_MINT_MAINNET,
        amountInMicroUsdc: 2_000_000,
        timestampIso: "2026-12-10T10:00:00Z",
        regimeAtExecution: "balanced",
      },
      {
        id: "s2",
        protocol: "jupiter",
        inputMint: SOL_MINT_MAINNET,
        outputMint: USDC_MINT_MAINNET,
        amountInMicroUsdc: 2_000_000,
        timestampIso: "2026-12-10T11:00:00Z",
        regimeAtExecution: "defensive",
        regimeChanged: true,
      },
    ];
    expect(auditCompliance({ swaps: regimeShiftSwaps }).status).toBe("clean");

    const spacedSwaps: SwapRecord[] = [
      {
        id: "s1",
        protocol: "jupiter",
        inputMint: USDC_MINT_MAINNET,
        outputMint: SOL_MINT_MAINNET,
        amountInMicroUsdc: 2_000_000,
        timestampIso: "2026-12-10T00:00:00Z",
      },
      {
        id: "s2",
        protocol: "jupiter",
        inputMint: SOL_MINT_MAINNET,
        outputMint: USDC_MINT_MAINNET,
        amountInMicroUsdc: 2_000_000,
        timestampIso: "2026-12-10T13:00:00Z", // 780 min > 720 min
      },
    ];
    expect(
      auditCompliance({ swaps: spacedSwaps, reverseSwapCooldownMinutes: 720 })
        .status
    ).toBe("clean");
  });

  it("detects rapid identical-amount ping-pong micro-loops", () => {
    const swaps: SwapRecord[] = [
      {
        id: "p1",
        protocol: "orca",
        inputMint: USDC_MINT_MAINNET,
        outputMint: SOL_MINT_MAINNET,
        amountInMicroUsdc: 1_000_000,
        timestampIso: "2026-12-10T10:00:00Z",
      },
      {
        id: "p2",
        protocol: "orca",
        inputMint: USDC_MINT_MAINNET,
        outputMint: SOL_MINT_MAINNET,
        amountInMicroUsdc: 1_010_000,
        timestampIso: "2026-12-10T10:15:00Z",
      },
      {
        id: "p3",
        protocol: "orca",
        inputMint: USDC_MINT_MAINNET,
        outputMint: SOL_MINT_MAINNET,
        amountInMicroUsdc: 1_000_000,
        timestampIso: "2026-12-10T10:30:00Z",
      },
    ];

    const report = auditCompliance({ swaps });
    expect(report.status).toBe("violation");
    expect(report.findings.some((f) => f.code === "PING_PONG_MICRO_LOOP")).toBe(
      true
    );
  });

  it("detects rolling 10-minute burst activity anomalies", () => {
    const swaps: SwapRecord[] = Array.from({ length: 6 }, (_, i) => ({
      id: `b${i}`,
      protocol: "jupiter" as const,
      inputMint: USDC_MINT_MAINNET,
      outputMint: `TOKEN_${i}`,
      amountInMicroUsdc: (i + 1) * 1_000_000,
      timestampIso: `2026-12-10T10:0${i}:00Z`,
    }));

    const report = auditCompliance({ swaps });
    expect(report.status).toBe("warning");
    expect(report.findings.some((f) => f.code === "BURST_ACTIVITY_ANOMALY")).toBe(
      true
    );
  });

  it("detects circular route rings, self-transfers, and historical reversals", () => {
    const report = auditCompliance({
      routes: [...DEFAULT_DAG_EDGES, CIRCULAR_DEMO_EDGE],
    });
    expect(report.status).toBe("violation");
    expect(report.findings.some((f) => f.code === "CIRCULAR_TRANSFER_RING")).toBe(
      true
    );

    const selfReport = auditCompliance({
      routes: [
        {
          id: "self-1",
          from: "commander_vault",
          to: "commander_vault",
          amountMicroUsdc: 1_000_000,
          hops: 1,
          channel: "multihopper",
          purpose: "Self loop",
          trmScreened: true,
        },
      ],
    });
    expect(selfReport.findings.some((f) => f.code === "SELF_TRANSFER")).toBe(
      true
    );
  });

  it("flags duplicate Ace prompts and free-trial-only receipts", () => {
    const dupReceipts: AceRequestReceipt[] = [
      {
        id: "r1",
        stepIndex: 1,
        service: "serp_search",
        mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
        toolName: "serp_google_search",
        promptSummary: "Solana yield APY scan!",
        fundingSource: "free_trial",
        creditsCharged: 0.05,
        status: "success",
        timestampIso: "2026-12-10T10:00:00Z",
      },
      {
        id: "r2",
        stepIndex: 2,
        service: "serp_search",
        mcpServerUrl: ACE_MCP_ENDPOINTS.serp,
        toolName: "serp_google_search",
        promptSummary: "  solana   yield apy scan ",
        fundingSource: "free_trial",
        creditsCharged: 0.05,
        status: "success",
        timestampIso: "2026-12-10T10:05:00Z",
      },
    ];

    const report = auditCompliance({ aceReceipts: dupReceipts });
    expect(report.status).toBe("warning");
    expect(report.findings.some((f) => f.code === "DUPLICATE_ACE_PROMPT")).toBe(
      true
    );
    expect(report.findings.some((f) => f.code === "TRIAL_CREDITS_ONLY")).toBe(
      true
    );
  });
});
