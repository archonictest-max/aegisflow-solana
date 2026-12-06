import { describe, expect, it } from "vitest";
import {
  detectMentionedHandles,
  evaluateTrackReadiness,
  exportSubmissionEvidence,
} from "../src/lib/evidence/exporter";
import {
  ARENA_PLAYBOOK_DAYS,
  CAPITAL_PRESETS,
  DEMO_ACE_RECEIPTS,
  DEMO_EVIDENCE_BUNDLE,
  DEMO_SOCIAL_POSTS,
  DEMO_TX_RESULT,
  DEMO_WALLET_RESULT,
  STEVE_CAPITAL_BLUEPRINTS,
  X_THREAD_PRESETS,
} from "../src/lib/presets";
import {
  EvidenceBundleInputSchema,
  EvidenceExportResultSchema,
  MAX_TWEET_CHARS,
  REQUIRED_X_HANDLES,
  TxVerificationResultSchema,
  WalletVerificationResultSchema,
  type EvidenceBundleInput,
} from "../src/lib/types";

describe("evidence/exporter.detectMentionedHandles", () => {
  it("matches all 4 required handles case-insensitively and avoids partial prefixes", () => {
    const text =
      "Shipping on @stevecapitalos with @oobeonsol, @MULTIHOPPER & @AceDataCloud!";
    expect(detectMentionedHandles(text)).toEqual([...REQUIRED_X_HANDLES.all]);

    // Must NOT match extended usernames
    expect(
      detectMentionedHandles("Shoutout to @OOBEonSolana and @MultihopperXYZ")
    ).toEqual([]);
  });
});

describe("evidence/exporter track readiness & bundle export", () => {
  it("exports DEMO_EVIDENCE_BUNDLE cleanly while clearly flagging demo data", () => {
    expect(
      EvidenceBundleInputSchema.safeParse(DEMO_EVIDENCE_BUNDLE).success
    ).toBe(true);
    expect(WalletVerificationResultSchema.safeParse(DEMO_WALLET_RESULT).success).toBe(
      true
    );
    expect(TxVerificationResultSchema.safeParse(DEMO_TX_RESULT).success).toBe(
      true
    );

    const exported = exportSubmissionEvidence(DEMO_EVIDENCE_BUNDLE);
    expect(EvidenceExportResultSchema.safeParse(exported).success).toBe(true);
    expect(exported.isDemoData).toBe(true);
    expect(exported.mode).toBe("demo");
    expect(exported.tracks).toHaveLength(3);
    // Demo data cannot reach "ready" until replaced with live mainnet proof
    expect(exported.tracks.every((t) => t.status === "partial")).toBe(true);
    expect(exported.submissionMarkdown).toContain("DEMO DATA ACTIVE");
    expect(exported.submissionMarkdown).toContain("$50 in Ace AI credits");
    expect(exported.submissionMarkdown).toContain("explorer.solana.com/tx/");

    const parsedJson = JSON.parse(exported.bundleJson);
    expect(parsedJson.isDemoData).toBe(true);
    expect(parsedJson.tracks).toHaveLength(3);
  });

  it("reaches 100/100 READY across all 3 tracks for a complete live evidence bundle", () => {
    const liveBundle: EvidenceBundleInput = {
      ...DEMO_EVIDENCE_BUNDLE,
      mode: "live",
      repoUrl: "https://github.com/example/aegisflow",
      liveAppUrl: "https://aegisflow.vercel.app",
      wallet: {
        ...DEMO_WALLET_RESULT,
        mode: "live",
        rpcEndpointLabel: "api.mainnet-beta.solana.com",
      },
      aceReceipts: DEMO_ACE_RECEIPTS.map((r) => ({ ...r, isDemo: false })),
      socialPosts: DEMO_SOCIAL_POSTS.map((p) => ({ ...p, isDemo: false })),
    };

    const tracks = evaluateTrackReadiness(liveBundle);
    expect(tracks).toHaveLength(3);
    for (const track of tracks) {
      expect(track.status, `track ${track.track}`).toBe("ready");
      expect(track.score, `track ${track.track}`).toBe(100);
      expect(track.missingHandles).toEqual([]);
    }

    const exported = exportSubmissionEvidence(liveBundle);
    expect(exported.isDemoData).toBe(false);
    expect(exported.overallReadinessScore).toBe(100);
    expect(exported.warnings).toEqual([]);
  });

  it("reports missing required handles accurately", () => {
    const missingSocial = evaluateTrackReadiness({
      ...DEMO_EVIDENCE_BUNDLE,
      socialPosts: [
        {
          id: "only-oobe",
          url: "https://x.com/example/status/123",
          track: "all",
          content: "Testing with @OOBEonSol only",
        },
      ],
    });

    const mh = missingSocial.find((t) => t.track === "multihopper")!;
    expect(mh.missingHandles).toEqual(["@Multihopper", "@SteveCapitalOS"]);

    const ace = missingSocial.find((t) => t.track === "acedatacloud")!;
    expect(ace.missingHandles).toEqual(["@acedatacloud", "@SteveCapitalOS"]);
  });
});

describe("presets invariants (tweets <= 280 chars, 18-day playbook, blueprints)", () => {
  it("keeps EVERY tweet in X_THREAD_PRESETS strictly <= 280 characters and includes required handles", () => {
    expect(X_THREAD_PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const thread of X_THREAD_PRESETS) {
      expect(thread.tweets.length).toBeGreaterThanOrEqual(1);
      const joined = thread.tweets.join("\n");
      const detected = detectMentionedHandles(joined);
      for (const req of thread.requiredHandles) {
        expect(
          detected,
          `thread "${thread.id}" missing handle ${req}`
        ).toContain(req);
      }

      thread.tweets.forEach((tweet, idx) => {
        expect(
          tweet.length,
          `thread "${thread.id}" tweet #${idx + 1} has ${tweet.length} chars (> ${MAX_TWEET_CHARS}): ${tweet}`
        ).toBeLessThanOrEqual(MAX_TWEET_CHARS);
      });
    }
  });

  it("provides exactly 18 playbook days from 2026-12-06 through 2026-12-24", () => {
    expect(ARENA_PLAYBOOK_DAYS).toHaveLength(18);
    expect(ARENA_PLAYBOOK_DAYS[0].day).toBe(1);
    expect(ARENA_PLAYBOOK_DAYS[0].date).toBe("2026-12-06");
    expect(ARENA_PLAYBOOK_DAYS[17].day).toBe(18);
    expect(ARENA_PLAYBOOK_DAYS[17].date).toBe("2026-12-24");

    for (let i = 1; i < ARENA_PLAYBOOK_DAYS.length; i++) {
      expect(ARENA_PLAYBOOK_DAYS[i].day).toBe(i + 1);
      expect(ARENA_PLAYBOOK_DAYS[i].date > ARENA_PLAYBOOK_DAYS[i - 1].date).toBe(
        true
      );
    }
  });

  it("validates CAPITAL_PRESETS and STEVE_CAPITAL_BLUEPRINTS JSON with zero real secrets", () => {
    expect(CAPITAL_PRESETS.lean20.policy.totalCapitalMicroUsdc).toBe(20_000_000);
    expect(CAPITAL_PRESETS.balanced30.policy.totalCapitalMicroUsdc).toBe(
      30_000_000
    );
    expect(CAPITAL_PRESETS.enhanced50.policy.totalCapitalMicroUsdc).toBe(
      50_000_000
    );

    expect(STEVE_CAPITAL_BLUEPRINTS).toHaveLength(5);
    for (const bp of STEVE_CAPITAL_BLUEPRINTS) {
      expect(() => JSON.parse(bp.configJson)).not.toThrow();
      expect(bp.configJson).not.toMatch(/sk-[A-Za-z0-9]{20,}/);
    }
  });
});
