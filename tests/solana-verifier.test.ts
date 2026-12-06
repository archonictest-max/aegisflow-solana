import { describe, expect, it, vi } from "vitest";
import {
  isValidSolanaPubkey,
  isValidSolanaSignature,
  redactRpcEndpointLabel,
  resolveSafeRpcUrl,
} from "../src/lib/solana/rpc";
import {
  verifyAgentTransactions,
  verifyAgentWallet,
} from "../src/lib/solana/verifier";
import {
  DEFAULT_SOLANA_RPC_URL,
  TxVerificationResultSchema,
  USDC_MINT_MAINNET,
  WalletVerificationResultSchema,
} from "../src/lib/types";

const SAMPLE_WALLET = "Aeg1sF1owTestWa11et1111111111111111111111111"; // 44 valid base58 chars
const SAMPLE_SIG_OK = "5TestSigPass".padEnd(88, "1");
const SAMPLE_SIG_FAIL = "4TestSigFai1".padEnd(88, "1");
const SAMPLE_SIG_MISS = "3TestSigMiss".padEnd(88, "1");

describe("solana/rpc SSRF protection & base58 validators", () => {
  it("defaults to official mainnet HTTPS RPC and allows safe custom HTTPS endpoints", () => {
    expect(resolveSafeRpcUrl(undefined)).toBe(DEFAULT_SOLANA_RPC_URL);
    expect(resolveSafeRpcUrl("   ")).toBe(DEFAULT_SOLANA_RPC_URL);
    expect(resolveSafeRpcUrl("https://mainnet.helius-rpc.com/?api-key=abc")).toBe(
      "https://mainnet.helius-rpc.com?api-key=abc"
    );
    expect(
      redactRpcEndpointLabel("https://mainnet.helius-rpc.com/?api-key=SECRET")
    ).toBe("mainnet.helius-rpc.com");
    // 172.32.0.1 is public (outside 172.16.0.0/12)
    expect(resolveSafeRpcUrl("https://172.32.0.1")).toBe("https://172.32.0.1");
  });

  it("blocks non-HTTPS, credentials, localhost, private IPv4, link-local & private IPv6", () => {
    const unsafeUrls = [
      "http://api.mainnet-beta.solana.com",
      "ftp://example.com",
      "https://user:pass@api.mainnet-beta.solana.com",
      "https://localhost:8899",
      "https://sub.localhost",
      "https://printer.local",
      "https://metadata.google.internal",
      "https://127.0.0.1:8899",
      "https://127.0.1.1",
      "https://10.0.0.1",
      "https://192.168.1.10",
      "https://172.16.0.1",
      "https://172.31.255.254",
      "https://169.254.169.254/latest/meta-data/",
      "https://0.0.0.0",
      "https://[::1]:8899",
      "https://[fe80::1]",
      "https://[fd12:3456::1]",
      "https://[::ffff:127.0.0.1]",
      "https://[::ffff:10.0.0.5]",
      "not-a-url",
    ];

    for (const bad of unsafeUrls) {
      expect(() => resolveSafeRpcUrl(bad), `expected block for ${bad}`).toThrow();
    }
  });

  it("validates Solana base58 pubkeys and signatures strictly", () => {
    expect(isValidSolanaPubkey(USDC_MINT_MAINNET)).toBe(true);
    expect(isValidSolanaPubkey(SAMPLE_WALLET)).toBe(true);
    expect(isValidSolanaPubkey("0x1234567890abcdef")).toBe(false);
    expect(isValidSolanaPubkey("InvalidChar0OIl111111111111111111111111111")).toBe(
      false
    );

    expect(isValidSolanaSignature(SAMPLE_SIG_OK)).toBe(true);
    expect(isValidSolanaSignature("too-short")).toBe(false);
  });
});

describe("solana/verifier.verifyAgentWallet (mocked fetch)", () => {
  it("sums canonical USDC SPL accounts + native SOL and evaluates >= 20 USDC minimum", async () => {
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        method: string;
        params: unknown[];
      };

      if (body.method === "getBalance") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: { context: { slot: 318_000_001 }, value: 25_000_000 }, // 0.025 SOL = $5 @ $200
          }),
          { status: 200 }
        );
      }

      if (body.method === "getTokenAccountsByOwner") {
        expect(body.params[1]).toEqual({ mint: USDC_MINT_MAINNET });
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: {
              context: { slot: 318_000_001 },
              value: [
                {
                  account: {
                    data: {
                      parsed: {
                        info: {
                          mint: USDC_MINT_MAINNET,
                          tokenAmount: { amount: "12500000", decimals: 6 },
                        },
                      },
                    },
                  },
                },
                {
                  account: {
                    data: {
                      parsed: {
                        info: {
                          mint: USDC_MINT_MAINNET,
                          tokenAmount: { amount: "4500000", decimals: 6 },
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

      throw new Error(`Unexpected RPC method: ${body.method}`);
    });

    const res = await verifyAgentWallet(
      { walletAddress: SAMPLE_WALLET, solPriceUsd: 200 },
      {
        rpcUrl: "https://mainnet.helius-rpc.com/?api-key=HIDDEN_KEY",
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(WalletVerificationResultSchema.safeParse(res).success).toBe(true);
    expect(res.mode).toBe("live");
    expect(res.rpcEndpointLabel).toBe("mainnet.helius-rpc.com");
    expect(res.usdcBalanceMicroUsdc).toBe(17_000_000);
    expect(res.solValueMicroUsdc).toBe(5_000_000);
    expect(res.totalValueMicroUsdc).toBe(22_000_000);
    expect(res.meetsMinimumCapital).toBe(true);
    expect(res.explorerUrl).toBe(
      `https://explorer.solana.com/address/${SAMPLE_WALLET}`
    );
    expect(JSON.stringify(res)).not.toContain("HIDDEN_KEY");
  });

  it("handles below-minimum capital cleanly and surfaces timeout errors cleanly", async () => {
    const lowBalanceFetch = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { method: string };
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result:
            body.method === "getBalance"
              ? { context: { slot: 10 }, value: 10_000_000 } // $1.80 @ $180
              : { context: { slot: 10 }, value: [] },
        }),
        { status: 200 }
      );
    });

    const low = await verifyAgentWallet(
      { walletAddress: SAMPLE_WALLET, solPriceUsd: 180 },
      { fetchImpl: lowBalanceFetch as unknown as typeof fetch }
    );
    expect(low.meetsMinimumCapital).toBe(false);
    expect(low.totalValueMicroUsdc).toBe(1_800_000);

    const abortFetch = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    await expect(
      verifyAgentWallet(
        { walletAddress: SAMPLE_WALLET },
        { fetchImpl: abortFetch as unknown as typeof fetch, timeoutMs: 120 }
      )
    ).rejects.toThrow(/timed out/i);
  });
});

describe("solana/verifier.verifyAgentTransactions (mocked fetch)", () => {
  it("verifies succeeded, failed, missing, out-of-window, and agent signer matches", async () => {
    const inWindowTs = Math.floor(Date.parse("2026-12-12T12:00:00Z") / 1000);
    const outWindowTs = Math.floor(Date.parse("2026-12-25T12:00:00Z") / 1000);

    const mockFetch = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        method: string;
        params: [string, { maxSupportedTransactionVersion: number }];
      };
      expect(body.method).toBe("getTransaction");
      expect(body.params[1].maxSupportedTransactionVersion).toBe(0);

      const sig = body.params[0];
      if (sig === SAMPLE_SIG_OK) {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: {
              slot: 318_100_000,
              blockTime: inWindowTs,
              meta: { err: null, fee: 15_000 },
              transaction: {
                message: {
                  accountKeys: [
                    { pubkey: SAMPLE_WALLET, signer: true, writable: true },
                    { pubkey: USDC_MINT_MAINNET, signer: false, writable: false },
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
      }

      if (sig === SAMPLE_SIG_FAIL) {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            result: {
              slot: 318_200_000,
              blockTime: outWindowTs,
              meta: { err: { InstructionError: [0, "Custom"] }, fee: 5_000 },
              transaction: {
                message: {
                  header: { numRequiredSignatures: 1 },
                  accountKeys: [
                    "OtherSigner111111111111111111111111111111111",
                    "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
                  ],
                  instructions: [{ programIdIndex: 1 }],
                },
              },
            },
          }),
          { status: 200 }
        );
      }

      return new Response(
        JSON.stringify({ jsonrpc: "2.0", id: 1, result: null }),
        { status: 200 }
      );
    });

    const res = await verifyAgentTransactions(
      {
        signatures: [SAMPLE_SIG_OK, SAMPLE_SIG_FAIL, SAMPLE_SIG_MISS],
        expectedAgentWallet: SAMPLE_WALLET,
        labelBySignature: { [SAMPLE_SIG_OK]: "MultiHopper Route #1" },
      },
      { fetchImpl: mockFetch as unknown as typeof fetch }
    );

    expect(TxVerificationResultSchema.safeParse(res).success).toBe(true);
    expect(res.totalRequested).toBe(3);
    expect(res.foundCount).toBe(2);
    expect(res.succeededCount).toBe(1);
    expect(res.inWindowCount).toBe(1);
    expect(res.agentMatchedCount).toBe(1);
    expect(res.totalFeeLamports).toBe(20_000);
    expect(res.records[0].label).toBe("MultiHopper Route #1");
    expect(res.records[0].explorerUrl).toBe(
      `https://explorer.solana.com/tx/${SAMPLE_SIG_OK}`
    );
    expect(res.records[1].succeeded).toBe(false);
    expect(res.records[1].withinChallengeWindow).toBe(false);
    expect(res.records[1].matchesAgentWallet).toBe(false);
    expect(res.records[2].found).toBe(false);
    expect(res.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects batches larger than 25 signatures", async () => {
    const tooMany = Array.from({ length: 26 }, () => SAMPLE_SIG_OK);
    await expect(
      verifyAgentTransactions({ signatures: tooMany })
    ).rejects.toThrow();
  });
});
