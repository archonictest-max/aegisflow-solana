import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as aceBriefingPost } from "@/app/api/ace/briefing/route";
import { POST as evidenceExportPost } from "@/app/api/evidence/export/route";
import { POST as simulatePost } from "@/app/api/simulate/route";
import { POST as verifyTxPost } from "@/app/api/verify/tx/route";
import { POST as verifyWalletPost } from "@/app/api/verify/wallet/route";
import { detectMentionedHandles } from "@/lib/evidence/exporter";
import { DEMO_EVIDENCE_BUNDLE } from "@/lib/presets";
import {
  AceBriefingRunResponseSchema,
  DEFAULT_SOLANA_RPC_URL,
  EvidenceExportResultSchema,
  MAX_TWEET_CHARS,
  REQUIRED_X_HANDLES,
  SimulationResultSchema,
  TxVerificationResultSchema,
  USDC_MINT_MAINNET,
  WalletVerificationResultSchema,
} from "@/lib/types";

const TEST_WALLET = "Aeg1sF1owRouteTestWa11et11111111111111111111"; // 43 valid base58 chars
const TEST_SIG_1 = "5ApiRouteSigPass".padEnd(88, "1");
const T_CO_URL_LENGTH = 23;

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function rawRequest(url: string, body: string): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("Next.js App Router POST API routes", () => {
  const originalFetch = globalThis.fetch;
  let savedSolanaRpc: string | undefined;
  let savedAceToken: string | undefined;

  beforeEach(() => {
    savedSolanaRpc = process.env.SOLANA_RPC_URL;
    savedAceToken = process.env.ACEDATACLOUD_API_TOKEN;
    delete process.env.SOLANA_RPC_URL;
    delete process.env.ACEDATACLOUD_API_TOKEN;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (savedSolanaRpc === undefined) {
      delete process.env.SOLANA_RPC_URL;
    } else {
      process.env.SOLANA_RPC_URL = savedSolanaRpc;
    }
    if (savedAceToken === undefined) {
      delete process.env.ACEDATACLOUD_API_TOKEN;
    } else {
      process.env.ACEDATACLOUD_API_TOKEN = savedAceToken;
    }
    vi.restoreAllMocks();
  });

  // --------------------------------------------------------------------------
  // 1. POST /api/simulate
  // --------------------------------------------------------------------------
  describe("POST /api/simulate", () => {
    it("returns deterministic 200 simulation payload for valid JSON and empty body defaults", async () => {
      const res = await simulatePost(
        jsonRequest("http://localhost/api/simulate", {
          totalCapitalMicroUsdc: 30_000_000,
          regime: "balanced",
          scenario: "sideways",
        })
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      const data = await res.json();
      expect(SimulationResultSchema.safeParse(data).success).toBe(true);
      expect(data.series).toHaveLength(18);

      const defaultRes = await simulatePost(
        rawRequest("http://localhost/api/simulate", "")
      );
      expect(defaultRes.status).toBe(200);
      expect(await defaultRes.json()).toEqual(data);
    });

    it("returns 400 on malformed JSON and 400 on Zod validation failure", async () => {
      const badJson = await simulatePost(
        rawRequest("http://localhost/api/simulate", "{bad-json")
      );
      expect(badJson.status).toBe(400);
      expect((await badJson.json()).error).toBe("INVALID_JSON");

      const badSchema = await simulatePost(
        jsonRequest("http://localhost/api/simulate", {
          totalCapitalMicroUsdc: -500,
          regime: "yolo",
        })
      );
      expect(badSchema.status).toBe(400);
      expect((await badSchema.json()).error).toBe("VALIDATION_ERROR");
    });
  });

  // --------------------------------------------------------------------------
  // 2. POST /api/verify/wallet
  // --------------------------------------------------------------------------
  describe("POST /api/verify/wallet", () => {
    it("verifies wallet balance via mocked RPC and ignores any client-supplied rpcUrl (SSRF guard)", async () => {
      const seenUrls: string[] = [];
      const mockFetch = vi.fn(
        async (url: string | URL | Request, init?: RequestInit) => {
          seenUrls.push(String(url));
          const payload = JSON.parse(String(init?.body)) as { method: string };
          if (payload.method === "getBalance") {
            return new Response(
              JSON.stringify({
                jsonrpc: "2.0",
                id: 1,
                result: { context: { slot: 318_500_000 }, value: 30_000_000 },
              }),
              { status: 200 }
            );
          }
          return new Response(
            JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              result: {
                context: { slot: 318_500_000 },
                value: [
                  {
                    account: {
                      data: {
                        parsed: {
                          info: {
                            mint: USDC_MINT_MAINNET,
                            tokenAmount: { amount: "25000000", decimals: 6 },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            }),
            { status: 200 }
          );
        }
      );
      globalThis.fetch = mockFetch as unknown as typeof fetch;

      const res = await verifyWalletPost(
        jsonRequest("http://localhost/api/verify/wallet", {
          walletAddress: TEST_WALLET,
          solPriceUsd: 200,
          rpcUrl: "http://127.0.0.1:8899", // must be strictly ignored
        })
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(seenUrls.every((u) => u === DEFAULT_SOLANA_RPC_URL)).toBe(true);

      const data = await res.json();
      expect(WalletVerificationResultSchema.safeParse(data).success).toBe(true);
      expect(data.usdcBalanceMicroUsdc).toBe(25_000_000);
      expect(data.solValueMicroUsdc).toBe(6_000_000);
      expect(data.meetsMinimumCapital).toBe(true);
    });

    it("returns 400 on malformed JSON or invalid wallet address", async () => {
      const badJson = await verifyWalletPost(
        rawRequest("http://localhost/api/verify/wallet", "{")
      );
      expect(badJson.status).toBe(400);
      expect((await badJson.json()).error).toBe("INVALID_JSON");

      const badWallet = await verifyWalletPost(
        jsonRequest("http://localhost/api/verify/wallet", {
          walletAddress: "0xNotSolana",
        })
      );
      expect(badWallet.status).toBe(400);
      expect((await badWallet.json()).error).toBe("VALIDATION_ERROR");
    });

    it("returns 502 with query-string-free error when upstream RPC fails", async () => {
      const secretKey = "SUPER_SECRET_RPC_API_KEY_42";
      process.env.SOLANA_RPC_URL = `https://mainnet.helius-rpc.com/?api-key=${secretKey}`;

      globalThis.fetch = vi.fn(async () => {
        throw new Error(
          `fetch failed calling https://mainnet.helius-rpc.com/?api-key=${secretKey}`
        );
      }) as unknown as typeof fetch;

      const res = await verifyWalletPost(
        jsonRequest("http://localhost/api/verify/wallet", {
          walletAddress: TEST_WALLET,
        })
      );

      expect(res.status).toBe(502);
      const bodyText = await res.text();
      expect(bodyText).not.toContain(secretKey);
      expect(bodyText).not.toContain("?api-key=");
      const parsed = JSON.parse(bodyText);
      expect(parsed.error).toBe("RPC_UPSTREAM_ERROR");
      expect(parsed.message).toContain("https://mainnet.helius-rpc.com");
    });
  });

  // --------------------------------------------------------------------------
  // 3. POST /api/verify/tx
  // --------------------------------------------------------------------------
  describe("POST /api/verify/tx", () => {
    it("verifies finalized mainnet transactions via mocked RPC", async () => {
      const blockTime = Math.floor(Date.parse("2026-12-14T10:00:00Z") / 1000);
      globalThis.fetch = vi.fn(async () => {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: {
              slot: 318_600_000,
              blockTime,
              meta: { err: null, fee: 10_000 },
              transaction: {
                message: {
                  accountKeys: [
                    { pubkey: TEST_WALLET, signer: true, writable: true },
                  ],
                  instructions: [
                    { programId: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" },
                  ],
                },
              },
            },
          }),
          { status: 200 }
        );
      }) as unknown as typeof fetch;

      const res = await verifyTxPost(
        jsonRequest("http://localhost/api/verify/tx", {
          signatures: [TEST_SIG_1],
          expectedAgentWallet: TEST_WALLET,
          labelBySignature: { [TEST_SIG_1]: "MultiHopper #1" },
        })
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(TxVerificationResultSchema.safeParse(data).success).toBe(true);
      expect(data.succeededCount).toBe(1);
      expect(data.agentMatchedCount).toBe(1);
      expect(data.inWindowCount).toBe(1);
    });

    it("returns 400 on malformed JSON, invalid signatures, and batch > 25", async () => {
      const badJson = await verifyTxPost(
        rawRequest("http://localhost/api/verify/tx", "not-json")
      );
      expect(badJson.status).toBe(400);
      expect((await badJson.json()).error).toBe("INVALID_JSON");

      const tooMany = Array.from({ length: 26 }, () => TEST_SIG_1);
      const batchRes = await verifyTxPost(
        jsonRequest("http://localhost/api/verify/tx", { signatures: tooMany })
      );
      expect(batchRes.status).toBe(400);
      expect((await batchRes.json()).error).toBe("VALIDATION_ERROR");

      const emptyRes = await verifyTxPost(
        jsonRequest("http://localhost/api/verify/tx", { signatures: [] })
      );
      expect(emptyRes.status).toBe(400);
    });

    it("returns 502 with sanitized query-string-free error on upstream RPC error", async () => {
      const secretKey = "TX_RPC_SECRET_999";
      process.env.SOLANA_RPC_URL = `https://rpc.example.com/v1?token=${secretKey}`;

      globalThis.fetch = vi.fn(async () => {
        throw new Error(
          `Upstream 503 at https://rpc.example.com/v1?token=${secretKey}`
        );
      }) as unknown as typeof fetch;

      const res = await verifyTxPost(
        jsonRequest("http://localhost/api/verify/tx", {
          signatures: [TEST_SIG_1],
        })
      );
      expect(res.status).toBe(502);
      const raw = await res.text();
      expect(raw).not.toContain(secretKey);
      expect(raw).not.toContain("?token=");
      expect(JSON.parse(raw).error).toBe("RPC_UPSTREAM_ERROR");
    });
  });

  // --------------------------------------------------------------------------
  // 4. POST /api/ace/briefing
  // --------------------------------------------------------------------------
  describe("POST /api/ace/briefing", () => {
    it("defaults to dry_run (200) without making any outbound network calls", async () => {
      const mockFetch = vi.fn();
      globalThis.fetch = mockFetch as unknown as typeof fetch;

      const res = await aceBriefingPost(
        rawRequest("http://localhost/api/ace/briefing", "")
      );
      expect(res.status).toBe(200);
      expect(mockFetch).not.toHaveBeenCalled();

      const data = await res.json();
      expect(AceBriefingRunResponseSchema.safeParse(data).success).toBe(true);
      expect(data.mode).toBe("dry_run");
      expect(data.liveTokenConfigured).toBe(false);
      expect(data.receipts).toHaveLength(6);
      expect(data.qualification.qualified).toBe(false);
    });

    it("returns 400 on malformed JSON and Zod validation errors", async () => {
      const badJson = await aceBriefingPost(
        rawRequest("http://localhost/api/ace/briefing", "{oops")
      );
      expect(badJson.status).toBe(400);
      expect((await badJson.json()).error).toBe("INVALID_JSON");

      const badMode = await aceBriefingPost(
        jsonRequest("http://localhost/api/ace/briefing", { mode: "unsafe" })
      );
      expect(badMode.status).toBe(400);
      expect((await badMode.json()).error).toBe("VALIDATION_ERROR");
    });

    it("returns 400 in live mode without confirmPaidSpend: true", async () => {
      process.env.ACEDATACLOUD_API_TOKEN = "ace_secret_should_not_echo";
      const res = await aceBriefingPost(
        jsonRequest("http://localhost/api/ace/briefing", {
          mode: "live",
          confirmPaidSpend: false,
        })
      );
      expect(res.status).toBe(400);
      const raw = await res.text();
      expect(raw).not.toContain("ace_secret_should_not_echo");
      const parsed = JSON.parse(raw);
      expect(parsed.error).toBe("PAID_SPEND_CONFIRMATION_REQUIRED");
      expect(parsed.liveTokenConfigured).toBe(true);
    });

    it("returns 503 in live mode when ACEDATACLOUD_API_TOKEN is missing", async () => {
      const res = await aceBriefingPost(
        jsonRequest("http://localhost/api/ace/briefing", {
          mode: "live",
          confirmPaidSpend: true,
        })
      );
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.error).toBe("ACE_TOKEN_NOT_CONFIGURED");
      expect(data.liveTokenConfigured).toBe(false);
    });

    it("redacts server API token if live upstream request fails", async () => {
      const secret = "ace_live_TOP_SECRET_TOKEN_XYZ_881";
      process.env.ACEDATACLOUD_API_TOKEN = secret;

      globalThis.fetch = vi.fn(async () => {
        throw new Error(`Unauthorized: invalid Bearer ${secret}`);
      }) as unknown as typeof fetch;

      const res = await aceBriefingPost(
        jsonRequest("http://localhost/api/ace/briefing", {
          mode: "live",
          confirmPaidSpend: true,
          stepIds: ["step-1-macro-serp"],
        })
      );

      expect(res.status).toBe(200);
      const raw = await res.text();
      expect(raw).not.toContain(secret);
      expect(raw).toContain("[REDACTED]");
      const parsed = JSON.parse(raw);
      expect(parsed.receipts[0].status).toBe("failed");

      // Also verify 502 path redacts secret when an unknown stepId throws out of runner
      const unknownStepRes = await aceBriefingPost(
        jsonRequest("http://localhost/api/ace/briefing", {
          mode: "live",
          confirmPaidSpend: true,
          stepIds: [`unknown-${secret}`],
        })
      );
      expect(unknownStepRes.status).toBe(502);
      const errRaw = await unknownStepRes.text();
      expect(errRaw).not.toContain(secret);
      expect(JSON.parse(errRaw).error).toBe("ACE_UPSTREAM_ERROR");
    });
  });

  // --------------------------------------------------------------------------
  // 5. POST /api/evidence/export
  // --------------------------------------------------------------------------
  describe("POST /api/evidence/export", () => {
    it("exports valid SUBMISSION.md and evidence-bundle.json for DEMO_EVIDENCE_BUNDLE", async () => {
      const res = await evidenceExportPost(
        jsonRequest("http://localhost/api/evidence/export", DEMO_EVIDENCE_BUNDLE)
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      const data = await res.json();
      expect(EvidenceExportResultSchema.safeParse(data).success).toBe(true);
      expect(data.isDemoData).toBe(true);
      expect(data.submissionMarkdown).toContain("AegisFlow");
      expect(() => JSON.parse(data.bundleJson)).not.toThrow();
    });

    it("returns 400 on malformed JSON or missing required policy", async () => {
      const badJson = await evidenceExportPost(
        rawRequest("http://localhost/api/evidence/export", "[unclosed")
      );
      expect(badJson.status).toBe(400);
      expect((await badJson.json()).error).toBe("INVALID_JSON");

      const badBody = await evidenceExportPost(
        jsonRequest("http://localhost/api/evidence/export", { mode: "live" })
      );
      expect(badBody.status).toBe(400);
      expect((await badBody.json()).error).toBe("VALIDATION_ERROR");
    });
  });
});

// ----------------------------------------------------------------------------
// 6. bounty-kit/social/x-threads.md tweet length & required @handle audit
// ----------------------------------------------------------------------------
describe("bounty-kit/social/x-threads.md compliance", () => {
  it("keeps every drafted tweet <= 280 chars (raw and with t.co 23-char URL placeholders) and includes required @handles", () => {
    const filePath = path.resolve(
      process.cwd(),
      "bounty-kit/social/x-threads.md"
    );
    const markdown = fs.readFileSync(filePath, "utf8");

    // Extract every ```text ... ``` fenced tweet block
    const fenceRegex = /```text\r?\n([\s\S]*?)\r?\n```/g;
    const tweets: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = fenceRegex.exec(markdown)) !== null) {
      tweets.push(match[1]);
    }

    expect(tweets.length).toBeGreaterThanOrEqual(16);

    const placeholderTco = "x".repeat(T_CO_URL_LENGTH);
    tweets.forEach((body, idx) => {
      expect(
        body.length,
        `x-threads.md tweet #${idx + 1} raw length ${body.length} exceeds ${MAX_TWEET_CHARS}`
      ).toBeLessThanOrEqual(MAX_TWEET_CHARS);

      const tcoExpanded = body.replace(/<[A-Z0-9_]+URL>/g, placeholderTco);
      expect(
        tcoExpanded.length,
        `x-threads.md tweet #${idx + 1} t.co-expanded length ${tcoExpanded.length} exceeds ${MAX_TWEET_CHARS}`
      ).toBeLessThanOrEqual(MAX_TWEET_CHARS);
    });

    // Verify all 4 required handles appear across the drafted tweets
    const allHandles = detectMentionedHandles(tweets.join("\n"));
    for (const handle of REQUIRED_X_HANDLES.all) {
      expect(allHandles).toContain(handle);
    }

    // Verify per-thread required handles using section headers
    const sections = markdown.split(/^## /m);
    const threadChecks: Array<{ heading: string; handles: readonly string[] }> =
      [
        { heading: "Thread 1", handles: REQUIRED_X_HANDLES.all },
        { heading: "Thread 2", handles: REQUIRED_X_HANDLES.multihopper },
        { heading: "Thread 3", handles: REQUIRED_X_HANDLES.acedatacloud },
      ];

    for (const check of threadChecks) {
      const section = sections.find((s) => s.startsWith(check.heading));
      expect(section, `Missing section "${check.heading}"`).toBeDefined();
      const found = detectMentionedHandles(section!);
      for (const h of check.handles) {
        expect(found, `${check.heading} missing ${h}`).toContain(h);
      }
    }
  });
});
