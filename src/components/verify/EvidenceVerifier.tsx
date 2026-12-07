"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { TrackReadinessGrid } from "@/components/overview/TrackReadinessGrid";
import { downloadTextFile } from "@/components/shared/download";
import {
  readStoredAceReceipts,
  readStoredSubmissionUrls,
  writeStoredSubmissionUrls,
} from "@/components/shared/storage";
import {
  BASE58_PUBKEY_REGEX,
  MAX_TWEET_CHARS,
  MAX_TX_VERIFY_BATCH,
  REQUIRED_X_HANDLES,
  SOLANA_EXPLORER_BASE_URL,
  USDC_MINT_MAINNET,
  type AceRequestReceipt,
  type DataMode,
  type EvidenceExportResult,
  type SocialPostRecord,
  type TrackId,
  type TxVerificationResult,
  type WalletVerificationResult,
} from "@/lib/types";
import {
  DEFAULT_DAG_EDGES,
  DEFAULT_MANDATE_POLICY,
  DEMO_ACE_RECEIPTS,
  DEMO_SOCIAL_POSTS,
  DEMO_SWAP_HISTORY,
  DEMO_TX_RESULT,
  DEMO_WALLET_RESULT,
} from "@/lib/presets";
import { detectMentionedHandles } from "@/lib/evidence/exporter";
import { evaluateAceQualification } from "@/lib/ace/pipeline";
import { formatSol, formatUsdc, shortenAddress } from "@/lib/format";

const SUPERTEAM_LISTING_URL =
  "https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards";

type UrlCheckStatus = "empty" | "valid" | "localhost" | "not_https" | "invalid";

function classifyPublicUrl(raw: string): UrlCheckStatus {
  const trimmed = raw.trim();
  if (!trimmed) return "empty";
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return "localhost";
    }
    if (parsed.protocol !== "https:") return "not_https";
    return "valid";
  } catch {
    return "invalid";
  }
}

function stripTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function parseSignatures(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function EvidenceVerifier() {
  const envWallet = process.env.NEXT_PUBLIC_AEGIS_AGENT_WALLET?.trim() ?? "";

  const [mode, setMode] = useState<DataMode>("demo");
  const [walletAddress, setWalletAddress] = useState<string>(
    envWallet || DEMO_WALLET_RESULT.walletAddress
  );
  const [solPriceUsd, setSolPriceUsd] = useState<string>("180");
  const [walletResult, setWalletResult] =
    useState<WalletVerificationResult | null>(DEMO_WALLET_RESULT);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [txInput, setTxInput] = useState<string>(() =>
    DEMO_TX_RESULT.records.map((r) => r.signature).join("\n")
  );
  const [txResult, setTxResult] = useState<TxVerificationResult | null>(
    DEMO_TX_RESULT
  );
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);

  const [aceReceipts, setAceReceipts] = useState<AceRequestReceipt[]>(
    () => DEMO_ACE_RECEIPTS
  );
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const [socialPosts, setSocialPosts] = useState<SocialPostRecord[]>(
    () => DEMO_SOCIAL_POSTS
  );
  const [newPostUrl, setNewPostUrl] = useState("");
  const [newPostTrack, setNewPostTrack] = useState<TrackId | "all">("all");
  const [newPostContent, setNewPostContent] = useState("");

  const [repoUrl, setRepoUrl] = useState("");
  const [liveAppUrl, setLiveAppUrl] = useState("");
  const [steveArenaUrl, setSteveArenaUrl] = useState("");
  const [urlsHydrated, setUrlsHydrated] = useState(false);
  const [notes, setNotes] = useState("");

  // Hydration-safe persistence for submission URLs (read strictly after mount)
  useEffect(() => {
    const stored = readStoredSubmissionUrls();
    if (stored) {
      setLiveAppUrl(stored.liveAppUrl);
      setRepoUrl(stored.repoUrl);
      setSteveArenaUrl(stored.steveArenaUrl);
    }
    setUrlsHydrated(true);
  }, []);

  useEffect(() => {
    if (!urlsHydrated) return;
    writeStoredSubmissionUrls({ liveAppUrl, repoUrl, steveArenaUrl });
  }, [liveAppUrl, repoUrl, steveArenaUrl, urlsHydrated]);

  const [exportResult, setExportResult] =
    useState<EvidenceExportResult | null>(null);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"markdown" | "json">("markdown");

  const aceQual = useMemo(
    () => evaluateAceQualification(aceReceipts),
    [aceReceipts]
  );

  const allMentionedHandles = useMemo(() => {
    const joined = socialPosts.map((p) => p.content).join("\n");
    return detectMentionedHandles(joined);
  }, [socialPosts]);

  const draftDetectedHandles = useMemo(
    () => detectMentionedHandles(newPostContent),
    [newPostContent]
  );

  // 1-to-1 derived 4-field kit for the live Superteam Earn Bounty Submission modal
  const superteamKit = useMemo(() => {
    const cleanLiveUrl = liveAppUrl.trim();
    const cleanRepoUrl = repoUrl.trim();
    const cleanArenaUrl = steveArenaUrl.trim();
    const cleanWallet = walletAddress.trim();

    const liveUrlStatus = classifyPublicUrl(cleanLiveUrl);
    const repoUrlStatus = classifyPublicUrl(cleanRepoUrl);

    // Field 1: Link to Your Submission * (prefers Live Public App URL, falls back to GitHub Repo)
    const field1Value = cleanLiveUrl || cleanRepoUrl;
    const field1Source = cleanLiveUrl
      ? "live_app"
      : cleanRepoUrl
      ? "github_repo"
      : "none";
    const field1Check = cleanLiveUrl ? liveUrlStatus : repoUrlStatus;

    let field1Badge: { tone: BadgeTone; label: string };
    let field1Warning: string | null = null;
    if (field1Check === "empty") {
      field1Badge = { tone: "rose", label: "Missing required" };
      field1Warning =
        "Enter your public Vercel/deployed app URL or public GitHub repo URL above before submitting.";
    } else if (field1Check === "localhost") {
      field1Badge = { tone: "rose", label: "Missing required" };
      field1Warning =
        "Localhost / private IP links are not accessible to judges. Deploy publicly (e.g. Vercel) or paste a public GitHub URL.";
    } else if (field1Check === "not_https" || field1Check === "invalid") {
      field1Badge = { tone: "rose", label: "Invalid URL" };
      field1Warning =
        "Use a valid public https:// URL accessible by everyone without login.";
    } else {
      field1Badge = { tone: "emerald", label: "Ready" };
    }

    // Field 2: Tweet Link (optional) — primary X launch post URL
    const postsWithUrl = socialPosts.filter((p) => p.url.trim().length > 0);
    const primaryPost =
      postsWithUrl.find((p) => p.track === "all") ??
      postsWithUrl.find((p) => p.track === "main") ??
      postsWithUrl[0] ??
      null;
    const field2Value = primaryPost ? primaryPost.url.trim() : "";
    const field2Check = classifyPublicUrl(field2Value);
    let field2Badge: { tone: BadgeTone; label: string };
    if (!primaryPost) {
      field2Badge = { tone: "amber", label: "Optional — add X URL" };
    } else if (primaryPost.isDemo || mode === "demo") {
      field2Badge = { tone: "amber", label: "Demo — replace before submit" };
    } else if (field2Check !== "valid") {
      field2Badge = { tone: "rose", label: "Invalid URL" };
    } else {
      field2Badge = { tone: "emerald", label: "Ready" };
    }

    // Field 3: Agent wallet address + Solana Explorer & Solscan tx links *
    const walletValid = BASE58_PUBKEY_REGEX.test(cleanWallet);
    const isField3Demo =
      mode === "demo" ||
      walletResult?.mode === "demo" ||
      txResult?.mode === "demo";

    const field3Lines: string[] = [];
    if (cleanWallet) {
      field3Lines.push(`Agent Wallet (Solana Mainnet): ${cleanWallet}`);
      field3Lines.push(
        `Solana Explorer: ${SOLANA_EXPLORER_BASE_URL}/address/${cleanWallet}`
      );
      field3Lines.push(`Solscan: https://solscan.io/account/${cleanWallet}`);
      if (walletResult && walletResult.walletAddress === cleanWallet) {
        field3Lines.push(
          `Balance Snapshot (${walletResult.mode.toUpperCase()}): ${walletResult.usdcBalanceFormatted} + ${walletResult.solBalanceFormatted} (~${formatUsdc(
            walletResult.totalValueMicroUsdc
          )} eq., ${
            walletResult.meetsMinimumCapital
              ? "meets >= 20 USDC min"
              : "BELOW 20 USDC min"
          })`
        );
      }
    } else {
      field3Lines.push(
        "Agent Wallet (Solana Mainnet): <paste Steve Capital agent pubkey>"
      );
    }

    const verifiedRecords = txResult?.records ?? [];
    if (verifiedRecords.length > 0) {
      field3Lines.push("");
      field3Lines.push(
        `Mainnet Transactions (${verifiedRecords.length} ${
          txResult?.mode === "demo" ? "demo — replace with live" : "verified"
        }):`
      );
      verifiedRecords.forEach((rec, idx) => {
        const tag = rec.label ? `${rec.label} · ` : "";
        const statusText = rec.succeeded
          ? "CONFIRMED"
          : rec.found
          ? "FAILED"
          : "PENDING";
        field3Lines.push(`${idx + 1}. [${tag}${statusText}] ${rec.signature}`);
        field3Lines.push(
          `   Explorer: ${SOLANA_EXPLORER_BASE_URL}/tx/${rec.signature}`
        );
        field3Lines.push(`   Solscan: https://solscan.io/tx/${rec.signature}`);
      });
    } else {
      const draftSigs = parseSignatures(txInput);
      if (draftSigs.length > 0) {
        field3Lines.push("");
        field3Lines.push(
          `Mainnet Transactions (${draftSigs.length} unverified — click Verify Transactions above):`
        );
        draftSigs.forEach((sig, idx) => {
          field3Lines.push(`${idx + 1}. ${sig}`);
          field3Lines.push(
            `   Explorer: ${SOLANA_EXPLORER_BASE_URL}/tx/${sig}`
          );
          field3Lines.push(`   Solscan: https://solscan.io/tx/${sig}`);
        });
      }
    }
    const field3Value = field3Lines.join("\n");

    let field3Badge: { tone: BadgeTone; label: string };
    if (!cleanWallet || !walletValid) {
      field3Badge = { tone: "rose", label: "Missing required" };
    } else if (isField3Demo) {
      field3Badge = { tone: "amber", label: "Demo — replace before submit" };
    } else if (walletResult && !walletResult.meetsMinimumCapital) {
      field3Badge = { tone: "amber", label: "Below 20 USDC min" };
    } else {
      field3Badge = { tone: "emerald", label: "Ready" };
    }

    // Field 4: Anything Else? (optional)
    const secondaryPosts = postsWithUrl.filter(
      (p) => !primaryPost || p.id !== primaryPost.id
    );
    const qualifyingReceipts = aceReceipts.filter((r) =>
      aceQual.qualifyingReceiptIds.includes(r.id)
    );
    const requestIds = qualifyingReceipts
      .map((r) => r.requestId?.trim())
      .filter((id): id is string => Boolean(id));
    const hasDemoAce = aceReceipts.some((r) => r.isDemo);
    const hasDemoSocial = socialPosts.some((p) => p.isDemo);

    const diagramUrl =
      liveUrlStatus === "valid"
        ? `${stripTrailingSlash(cleanLiveUrl)}/diagrams/aegisflow-architecture.svg`
        : "<live-app-url>/diagrams/aegisflow-architecture.svg";

    const field4Lines: string[] = [
      "Project: AegisFlow — Autonomous Solana Micro-Treasury & Routing Sentinel (Targeting All 3 Tracks: Main, MultiHopper, Ace Data Cloud)",
    ];

    if (field1Source === "live_app") {
      field4Lines.push(
        `GitHub Repository: ${
          cleanRepoUrl || "<add public GitHub repository URL>"
        }`
      );
    } else if (cleanLiveUrl) {
      field4Lines.push(`Live Dashboard URL: ${cleanLiveUrl}`);
    }

    if (cleanArenaUrl) {
      field4Lines.push(`Steve Arena Profile: ${cleanArenaUrl}`);
    }

    field4Lines.push(`Architecture Diagram (16:9 SVG): ${diagramUrl}`);
    field4Lines.push("");
    field4Lines.push(
      "Steve Capital 4-Agent Hierarchy: AegisFlow Commander (hard spending caps, slippage/gas-floor/drawdown guards, kill switch) -> AegisYield (Kamino USDC + guarded DEX micro-DCA), AegisRouter (strict non-circular MultiHopper DAG + TRM screening + MagicBlock private reserve; multi-hop principal counted once), AegisIntel (Ace Data Cloud 6-step paid multimedia MCP pipeline)."
    );
    field4Lines.push("");
    field4Lines.push(
      `Ace Data Cloud MCP Proof${hasDemoAce ? " [DEMO — replace]" : ""}: ${
        aceQual.qualifyingPaidCount
      }/${
        aceQual.requiredPaidCount
      } distinct successful paid requests (purchased credits only; trial credits excluded; ${aceQual.totalPaidCreditsCharged.toFixed(
        2
      )} credits across ${
        aceQual.distinctServicesUsed.length > 0
          ? aceQual.distinctServicesUsed.join(", ")
          : "no services yet"
      }).`
    );
    if (requestIds.length > 0) {
      field4Lines.push(`Ace Paid Request IDs: ${requestIds.join(", ")}`);
    }

    if (secondaryPosts.length > 0) {
      field4Lines.push("");
      field4Lines.push(
        `Additional Track X Threads${hasDemoSocial ? " [DEMO]" : ""}:`
      );
      secondaryPosts.forEach((p) => {
        field4Lines.push(`- [${p.track}] ${p.url.trim()}`);
      });
    }

    const missingHandles = REQUIRED_X_HANDLES.all.filter(
      (h) => !allMentionedHandles.includes(h)
    );
    field4Lines.push(
      `Sponsor X Tags Detected: ${
        allMentionedHandles.length > 0
          ? allMentionedHandles.join(" ")
          : "none yet"
      }${
        missingHandles.length > 0
          ? ` (missing: ${missingHandles.join(", ")})`
          : " (all 4 verified)"
      }`
    );

    if (notes.trim()) {
      field4Lines.push("");
      field4Lines.push(`Notes: ${notes.trim()}`);
    }

    const field4Value = field4Lines.join("\n");
    const isField4Demo = mode === "demo" || hasDemoAce || hasDemoSocial;
    const field4Badge: { tone: BadgeTone; label: string } = isField4Demo
      ? { tone: "amber", label: "Demo — replace before submit" }
      : { tone: "emerald", label: "Ready" };

    const readyCount = [
      field1Badge.label === "Ready",
      field2Badge.label === "Ready",
      field3Badge.label === "Ready",
      field4Badge.label === "Ready",
    ].filter(Boolean).length;

    return {
      field1Value,
      field1Source,
      field1Badge,
      field1Warning,
      field2Value,
      field2Badge,
      field3Value,
      field3Badge,
      field4Value,
      field4Badge,
      readyCount,
      liveUrlStatus,
      repoUrlStatus,
    };
  }, [
    liveAppUrl,
    repoUrl,
    steveArenaUrl,
    walletAddress,
    walletResult,
    txResult,
    txInput,
    socialPosts,
    aceReceipts,
    aceQual,
    allMentionedHandles,
    mode,
    notes,
  ]);

  function loadDemoDataset() {
    setMode("demo");
    setWalletAddress(DEMO_WALLET_RESULT.walletAddress);
    setWalletResult(DEMO_WALLET_RESULT);
    setWalletError(null);
    setTxInput(DEMO_TX_RESULT.records.map((r) => r.signature).join("\n"));
    setTxResult(DEMO_TX_RESULT);
    setTxError(null);
    setAceReceipts(DEMO_ACE_RECEIPTS);
    setSocialPosts(DEMO_SOCIAL_POSTS);
    setExportResult(null);
    setSyncMessage("Loaded complete synthetic demo evidence dataset.");
  }

  function resetToLiveBlank() {
    setMode("live");
    setWalletAddress(envWallet);
    setWalletResult(null);
    setWalletError(null);
    setTxInput("");
    setTxResult(null);
    setTxError(null);
    setAceReceipts([]);
    setSocialPosts([]);
    setExportResult(null);
    setSyncMessage("Cleared demo placeholders — ready for live mainnet proofs.");
  }

  function syncFromIntelStudio() {
    const stored = readStoredAceReceipts();
    if (!stored || stored.length === 0) {
      setSyncMessage(
        "No custom receipts found in Intel Studio localStorage yet. Log receipts on /intel first."
      );
      return;
    }
    setAceReceipts(stored);
    const hasOnlyLive = stored.every((r) => !r.isDemo);
    setSyncMessage(
      `Synced ${stored.length} Ace receipt(s) from Intel Studio (${
        hasOnlyLive ? "user-logged live" : "contains demo entries"
      }).`
    );
  }

  async function handleVerifyWallet(event: FormEvent) {
    event.preventDefault();
    setWalletLoading(true);
    setWalletError(null);
    try {
      const res = await fetch("/api/verify/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: walletAddress.trim(),
          solPriceUsd: Number(solPriceUsd) || 180,
        }),
      });
      const data = (await res.json()) as
        | WalletVerificationResult
        | { error?: string; message?: string };
      if (!res.ok) {
        setWalletError(
          "message" in data && data.message
            ? data.message
            : "Wallet verification failed."
        );
        return;
      }
      setWalletResult(data as WalletVerificationResult);
      setMode("live");
    } catch (err) {
      setWalletError(
        err instanceof Error ? err.message : "Network error calling RPC route."
      );
    } finally {
      setWalletLoading(false);
    }
  }

  async function handleVerifyTx(event: FormEvent) {
    event.preventDefault();
    const signatures = parseSignatures(txInput);
    if (signatures.length === 0) {
      setTxError("Paste at least one Solana base58 transaction signature.");
      return;
    }
    if (signatures.length > MAX_TX_VERIFY_BATCH) {
      setTxError(
        `Maximum ${MAX_TX_VERIFY_BATCH} signatures per batch (received ${signatures.length}).`
      );
      return;
    }

    setTxLoading(true);
    setTxError(null);
    try {
      const res = await fetch("/api/verify/tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signatures,
          expectedAgentWallet: walletAddress.trim() || undefined,
        }),
      });
      const data = (await res.json()) as
        | TxVerificationResult
        | { error?: string; message?: string };
      if (!res.ok) {
        setTxError(
          "message" in data && data.message
            ? data.message
            : "Transaction batch verification failed."
        );
        return;
      }
      setTxResult(data as TxVerificationResult);
      setMode("live");
    } catch (err) {
      setTxError(
        err instanceof Error ? err.message : "Network error calling tx verifier."
      );
    } finally {
      setTxLoading(false);
    }
  }

  function handleAddSocialPost(event: FormEvent) {
    event.preventDefault();
    const content = newPostContent.trim();
    if (!content) return;
    const rec: SocialPostRecord = {
      id: `post-${Date.now()}`,
      url: newPostUrl.trim(),
      track: newPostTrack,
      content,
      postedAtIso: new Date().toISOString(),
      detectedHandles: detectMentionedHandles(content),
      characterCount: content.length,
      isDemo: false,
    };
    setSocialPosts((prev) => [...prev, rec]);
    setNewPostUrl("");
    setNewPostContent("");
  }

  async function handleExportEvidence() {
    setExportLoading(true);
    setExportError(null);
    try {
      const payload = {
        projectName: "AegisFlow",
        agentName: "AegisFlow Commander",
        mode,
        repoUrl: repoUrl.trim() || "",
        liveAppUrl: liveAppUrl.trim() || "",
        steveArenaUrl: steveArenaUrl.trim() || "",
        wallet: walletResult ?? undefined,
        agentWalletAddress: walletAddress.trim() || "",
        policy: DEFAULT_MANDATE_POLICY,
        dagRoutes: DEFAULT_DAG_EDGES,
        historicalDagRoutes: [],
        swaps: mode === "demo" ? DEMO_SWAP_HISTORY : [],
        verifiedTransactions: txResult?.records ?? [],
        aceReceipts,
        socialPosts,
        notes: notes.trim() || undefined,
      };

      const res = await fetch("/api/evidence/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as
        | EvidenceExportResult
        | { error?: string; message?: string };
      if (!res.ok) {
        setExportError(
          "message" in data && data.message
            ? data.message
            : "Evidence export failed validation. Ensure URLs start with https://."
        );
        return;
      }
      setExportResult(data as EvidenceExportResult);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Network error generating export."
      );
    } finally {
      setExportLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <ModeBanner
        mode={mode}
        message={
          mode === "live"
            ? "Live Mainnet Read-Only Mode active. RPC queries execute server-side using SOLANA_RPC_URL (HTTPS allowlisted). Zero private keys required."
            : "Preloaded with synthetic Demo Evidence Dataset so you can preview full SUBMISSION.md generation immediately. Click 'Verify on Mainnet' or 'Clear to Live Mode' to audit real proofs."
        }
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F1F5F9] sm:text-2xl">
            Live Mainnet Evidence Verifier &amp; Export
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            Read-only Solana mainnet balance &amp; transaction auditor, X
            <code className="mx-1 text-emerald-300">@handle</code> scanner, and
            one-click <code className="text-cyan-300">SUBMISSION.md</code>{" "}
            bundler.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadDemoDataset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1E293B] bg-[#0E1525] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/40"
          >
            <Database className="h-3.5 w-3.5 text-amber-400" />
            <span>Load Demo Dataset</span>
          </button>
          <button
            type="button"
            onClick={syncFromIntelStudio}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/12 px-3 py-2 text-xs font-medium text-violet-200 hover:bg-violet-500/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync from Intel Studio</span>
          </button>
          <button
            type="button"
            onClick={resetToLiveBlank}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1E293B] bg-[#090F1B] px-3 py-2 text-xs text-[#94A3B8] hover:text-white"
          >
            <span>Blank Live Mode</span>
          </button>
        </div>
      </div>

      {/* Zero Private Key Security Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2 text-[11px] text-slate-300">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            <strong className="text-emerald-200">Read-Only Security:</strong>{" "}
            Never paste private keys, seed phrases, or API keys. Only public
            base58 addresses and transaction signatures are accepted.
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#64748B]">
          USDC Mint: {shortenAddress(USDC_MINT_MAINNET, 6, 6)}
        </span>
      </div>

      {syncMessage ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-100">
          <span>{syncMessage}</span>
          <button
            type="button"
            onClick={() => setSyncMessage(null)}
            className="cursor-pointer text-[11px] text-cyan-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Prominent Superteam Earn 4-Field Quick-Paste Kit */}
      <Card accent="emerald">
        <CardHeader
          title="Superteam Earn Form — Quick-Paste 4-Field Kit"
          subtitle="Mapped 1-to-1 to the live Superteam Earn Bounty Submission modal. Copy each field directly after replacing demo placeholders with your real mainnet proofs."
          badge={
            <Badge
              tone={
                superteamKit.readyCount === 4
                  ? "emerald"
                  : mode === "demo"
                  ? "amber"
                  : "cyan"
              }
              dot
            >
              {superteamKit.readyCount}/4 Live Ready
            </Badge>
          }
          action={
            <a
              href={SUPERTEAM_LISTING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/22"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Listing</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          }
        />

        {/* Deadline & Credit Callout */}
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Submissions remain editable until{" "}
            <strong className="text-amber-200">
              Dec 24, 2026 at 10:59 PM UTC
            </strong>{" "}
            and consume{" "}
            <strong className="text-amber-200">1 Superteam Earn credit</strong>.
            Replace demo placeholders with your real public URL, funded Steve
            Capital wallet (≥ 20 USDC), mainnet tx links, and live X URLs before
            clicking Submit.
          </p>
        </div>

        {/* Persisted Public URL Inputs */}
        <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-[#1E293B] bg-[#090F1B] p-3.5 md:grid-cols-2">
          <label className="block text-xs">
            <span className="mb-1 flex items-center justify-between gap-2 text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <Globe className="h-3.5 w-3.5 text-emerald-400" />
                Live Public App URL
              </span>
              <span className="font-mono text-[10px] text-[#64748B]">
                saved locally
              </span>
            </span>
            <input
              type="url"
              value={liveAppUrl}
              onChange={(e) => setLiveAppUrl(e.target.value)}
              placeholder="https://aegisflow.vercel.app"
              className="w-full rounded-lg border border-[#1E293B] bg-[#0E1525] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
            />
            {superteamKit.liveUrlStatus === "localhost" ? (
              <span className="mt-1 block text-[10px] text-rose-300">
                Localhost / private IPs cannot be opened by Superteam judges.
              </span>
            ) : null}
          </label>

          <label className="block text-xs">
            <span className="mb-1 flex items-center justify-between gap-2 text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <FileText className="h-3.5 w-3.5 text-cyan-400" />
                Public GitHub Repo URL
              </span>
              <span className="font-mono text-[10px] text-[#64748B]">
                saved locally
              </span>
            </span>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/<owner>/aegisflow"
              className="w-full rounded-lg border border-[#1E293B] bg-[#0E1525] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none"
            />
            {superteamKit.repoUrlStatus === "localhost" ? (
              <span className="mt-1 block text-[10px] text-rose-300">
                Use a public GitHub https:// URL instead of localhost.
              </span>
            ) : null}
          </label>
        </div>

        {/* 4 Exact Modal Copy-Ready Fields */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {/* Field 1 */}
          <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#1E293B] bg-[#070C16] p-3.5">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-emerald-300">
                      FIELD 1
                    </span>
                    <Badge tone={superteamKit.field1Badge.tone} dot>
                      {superteamKit.field1Badge.label}
                    </Badge>
                  </div>
                  <h3 className="mt-1 text-xs font-semibold text-[#F1F5F9]">
                    Link to Your Submission{" "}
                    <span className="text-rose-400">*</span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Make sure this link is accessible by everyone!{" "}
                    {superteamKit.field1Source === "live_app"
                      ? "(Using Live App URL)"
                      : superteamKit.field1Source === "github_repo"
                      ? "(Fallback: GitHub Repo URL)"
                      : "(Prefers Live App URL, falls back to GitHub)"}
                  </p>
                </div>
                <CopyButton
                  text={superteamKit.field1Value}
                  label="Copy Field 1"
                  variant="emerald"
                  size="xs"
                />
              </div>

              <div className="mt-2.5 overflow-x-auto rounded-lg border border-[#1E293B] bg-[#0B1220] px-3 py-2 font-mono text-[11px] text-slate-200">
                {superteamKit.field1Value || (
                  <span className="text-slate-500">
                    https://aegisflow.vercel.app
                  </span>
                )}
              </div>
              {superteamKit.field1Warning ? (
                <p className="mt-1.5 text-[11px] text-rose-300">
                  {superteamKit.field1Warning}
                </p>
              ) : null}
            </div>
          </div>

          {/* Field 2 */}
          <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#1E293B] bg-[#070C16] p-3.5">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-violet-300">
                      FIELD 2
                    </span>
                    <Badge tone={superteamKit.field2Badge.tone} dot>
                      {superteamKit.field2Badge.label}
                    </Badge>
                  </div>
                  <h3 className="mt-1 text-xs font-semibold text-[#F1F5F9]">
                    Tweet Link{" "}
                    <span className="font-normal text-[#64748B]">
                      (optional)
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Auto-picked from your primary X launch post in Step 4 below.
                  </p>
                </div>
                <CopyButton
                  text={superteamKit.field2Value}
                  label="Copy Field 2"
                  variant="violet"
                  size="xs"
                />
              </div>

              <div className="mt-2.5 overflow-x-auto rounded-lg border border-[#1E293B] bg-[#0B1220] px-3 py-2 font-mono text-[11px] text-slate-200">
                {superteamKit.field2Value || (
                  <span className="text-slate-500">
                    Add your live X launch thread URL in Step 4 below
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Field 3 */}
          <div className="flex min-w-0 flex-col rounded-xl border border-[#1E293B] bg-[#070C16] p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] font-semibold text-cyan-300">
                    FIELD 3
                  </span>
                  <Badge tone={superteamKit.field3Badge.tone} dot>
                    {superteamKit.field3Badge.label}
                  </Badge>
                </div>
                <h3 className="mt-1 text-xs font-semibold leading-snug text-[#F1F5F9]">
                  Share your agent wallet address + any transaction link on
                  Solana explorer / solscan if relevant.{" "}
                  <span className="text-rose-400">*</span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Combines public key + Solana Explorer &amp; Solscan wallet and
                  tx links (zero private keys).
                </p>
              </div>
              <CopyButton
                text={superteamKit.field3Value}
                label="Copy Field 3"
                variant="cyan"
                size="xs"
              />
            </div>

            <pre className="mt-2.5 max-h-48 overflow-auto rounded-lg border border-[#1E293B] bg-[#0B1220] p-3 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap break-all text-cyan-100/90">
              {superteamKit.field3Value}
            </pre>
          </div>

          {/* Field 4 */}
          <div className="flex min-w-0 flex-col rounded-xl border border-[#1E293B] bg-[#070C16] p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] font-semibold text-emerald-300">
                    FIELD 4
                  </span>
                  <Badge tone={superteamKit.field4Badge.tone} dot>
                    {superteamKit.field4Badge.label}
                  </Badge>
                </div>
                <h3 className="mt-1 text-xs font-semibold text-[#F1F5F9]">
                  Anything Else?{" "}
                  <span className="font-normal text-[#64748B]">(optional)</span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Includes GitHub repo, secondary X threads, Ace MCP paid proof
                  &amp; request IDs, diagram URL, and 4-agent summary.
                </p>
              </div>
              <CopyButton
                text={superteamKit.field4Value}
                label="Copy Field 4"
                variant="emerald"
                size="xs"
              />
            </div>

            <pre className="mt-2.5 max-h-48 overflow-auto rounded-lg border border-[#1E293B] bg-[#0B1220] p-3 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap break-words text-slate-200">
              {superteamKit.field4Value}
            </pre>
          </div>
        </div>
      </Card>

      {/* Wallet + TX Verification Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Step 1: Agent Wallet Verifier */}
        <Card accent="emerald" className="xl:col-span-5">
          <CardHeader
            title="1. Agent Wallet Balance Check"
            subtitle="Checks canonical mainnet USDC SPL + native SOL balance against the ≥ 20 USDC requirement."
            badge={<Badge tone="emerald">POST /api/verify/wallet</Badge>}
          />

          <form onSubmit={handleVerifyWallet} className="space-y-3">
            <label className="block text-xs">
              <span className="mb-1 block text-[#94A3B8]">
                Solana Agent Wallet Public Key (base58)
              </span>
              <input
                type="text"
                required
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                placeholder="Enter 32–44 char Solana public key..."
                className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </label>

            <div className="flex flex-wrap items-end gap-2.5">
              <label className="min-w-[130px] flex-1 text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  SOL/USD Reference Price
                </span>
                <input
                  type="number"
                  min={1}
                  step={0.5}
                  value={solPriceUsd}
                  onChange={(e) => setSolPriceUsd(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </label>

              <button
                type="submit"
                disabled={walletLoading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
              >
                {walletLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wallet className="h-3.5 w-3.5" />
                )}
                <span>Verify on Mainnet</span>
              </button>
            </div>
          </form>

          {walletError ? (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/12 p-2.5 text-xs text-rose-200"
            >
              {walletError}
            </div>
          ) : null}

          {walletResult ? (
            <div className="mt-4 space-y-2.5 rounded-xl border border-[#1E293B] bg-[#090F1B] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge
                    tone={walletResult.meetsMinimumCapital ? "emerald" : "rose"}
                    dot
                  >
                    {walletResult.meetsMinimumCapital
                      ? "≥ 20 USDC Qualified"
                      : "Below 20 USDC Min"}
                  </Badge>
                  <Badge tone={walletResult.mode === "live" ? "cyan" : "amber"}>
                    {walletResult.mode.toUpperCase()}
                  </Badge>
                </div>
                <a
                  href={walletResult.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                >
                  <span>Explorer</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 font-mono tabular-nums">
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2">
                  <div className="text-[10px] text-[#64748B]">USDC</div>
                  <div className="mt-0.5 text-xs font-semibold text-emerald-300">
                    {walletResult.usdcBalanceFormatted}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2">
                  <div className="text-[10px] text-[#64748B]">SOL</div>
                  <div className="mt-0.5 text-xs font-semibold text-cyan-300">
                    {walletResult.solBalanceFormatted}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2">
                  <div className="text-[10px] text-[#64748B]">Total Eq.</div>
                  <div className="mt-0.5 text-xs font-semibold text-white">
                    {formatUsdc(walletResult.totalValueMicroUsdc)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#64748B]">
                <span>RPC: {walletResult.rpcEndpointLabel}</span>
                {walletResult.slot ? (
                  <span className="font-mono">
                    slot {walletResult.slot.toLocaleString()}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </Card>

        {/* Step 2: Transaction Batch Verifier */}
        <Card accent="cyan" className="xl:col-span-7">
          <CardHeader
            title="2. Mainnet Transaction Signature Verifier"
            subtitle={`Paste up to ${MAX_TX_VERIFY_BATCH} base58 signatures (newline or comma separated) to verify finality, agent signer match, and challenge window.`}
            badge={<Badge tone="cyan">POST /api/verify/tx</Badge>}
          />

          <form onSubmit={handleVerifyTx} className="space-y-3">
            <textarea
              rows={3}
              aria-label="Solana mainnet transaction signatures"
              value={txInput}
              onChange={(e) => setTxInput(e.target.value)}
              placeholder="Paste 86–90 char Solana mainnet tx signatures, one per line..."
              className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 font-mono text-[11px] text-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#64748B]">
                {parseSignatures(txInput).length} / {MAX_TX_VERIFY_BATCH}{" "}
                signatures parsed
              </span>
              <button
                type="submit"
                disabled={txLoading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                {txLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>Verify Transactions</span>
              </button>
            </div>
          </form>

          {txError ? (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/12 p-2.5 text-xs text-rose-200"
            >
              {txError}
            </div>
          ) : null}

          {txResult ? (
            <div className="mt-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge tone="emerald">
                  {txResult.succeededCount}/{txResult.totalRequested} Succeeded
                </Badge>
                <Badge tone="cyan">
                  {txResult.inWindowCount} In Window
                </Badge>
                <Badge tone="neutral">
                  Fees: {formatSol(txResult.totalFeeLamports, 5)}
                </Badge>
                <Badge tone={txResult.mode === "live" ? "emerald" : "amber"}>
                  {txResult.mode.toUpperCase()}
                </Badge>
              </div>

              <div className="max-h-48 overflow-auto rounded-xl border border-[#1E293B] bg-[#090F1B]">
                <table className="w-full min-w-[520px] border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-[#1E293B] text-[10px] text-[#64748B] uppercase">
                      <th className="px-3 py-2">Signature</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-2 py-2">Window</th>
                      <th className="px-2 py-2 text-right">Fee</th>
                      <th className="px-3 py-2 text-right">Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/60 font-mono">
                    {txResult.records.map((rec) => (
                      <tr key={rec.signature}>
                        <td className="px-3 py-2 text-slate-200">
                          {shortenAddress(rec.signature, 8, 8)}
                          {rec.label ? (
                            <span className="ml-1.5 font-sans text-[10px] text-[#94A3B8]">
                              ({rec.label})
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2 py-2">
                          {rec.succeeded ? (
                            <span className="text-emerald-400">OK</span>
                          ) : rec.found ? (
                            <span className="text-rose-400">ERR</span>
                          ) : (
                            <span className="text-amber-300">NOT FOUND</span>
                          )}
                        </td>
                        <td className="px-2 py-2">
                          {rec.withinChallengeWindow ? (
                            <span className="text-emerald-300">Valid</span>
                          ) : (
                            <span className="text-amber-300">Outside</span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right text-slate-300 tabular-nums">
                          {formatSol(rec.feeLamports, 5)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <a
                            href={rec.explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-cyan-300 hover:underline"
                          >
                            <span>Tx</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </Card>
      </div>

      {/* Step 3: Ace Receipts Summary & X Posts / Required Handles */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card accent="violet" className="xl:col-span-4">
          <CardHeader
            title="3. Ace Data Cloud Receipts"
            subtitle="Purchased-credit receipts included in the bundle."
            badge={
              <Badge tone={aceQual.qualified ? "emerald" : "amber"} dot>
                {aceQual.qualifyingPaidCount}/{aceQual.requiredPaidCount} Paid
              </Badge>
            }
          />
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#1E293B] bg-[#090F1B] p-3">
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Total loaded:</span>
                <span className="font-mono text-slate-100">
                  {aceReceipts.length}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[#94A3B8]">Qualifying paid distinct:</span>
                <span className="font-mono font-semibold text-violet-300">
                  {aceQual.qualifyingPaidCount}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[#94A3B8]">Credits charged:</span>
                <span className="font-mono text-slate-200">
                  {aceQual.totalPaidCreditsCharged.toFixed(2)}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[#94A3B8]">Excluded (trial/dup/fail):</span>
                <span className="font-mono text-amber-300">
                  {aceQual.excludedFreeTrialCount +
                    aceQual.excludedDuplicatePromptCount +
                    aceQual.excludedNonSuccessCount}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={syncFromIntelStudio}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Sync Logged Receipts from /intel</span>
              </button>
              <Link
                href="/intel"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 text-xs text-slate-300 hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                <span>Manage Receipts in Intel Studio</span>
              </Link>
            </div>
          </div>
        </Card>

        <Card className="xl:col-span-8">
          <CardHeader
            title="4. Public X / Twitter Posts & Required @Handles"
            subtitle="Live regex check ensuring all 4 sponsor handles are tagged across your submission posts."
            action={
              <div className="flex flex-wrap gap-1.5">
                {REQUIRED_X_HANDLES.all.map((handle) => {
                  const found = allMentionedHandles.includes(handle);
                  return (
                    <Badge
                      key={handle}
                      tone={found ? "emerald" : "amber"}
                      dot
                    >
                      {handle}
                    </Badge>
                  );
                })}
              </div>
            }
          />

          <form
            onSubmit={handleAddSocialPost}
            className="mb-4 space-y-2.5 rounded-xl border border-[#1E293B] bg-[#090F1B] p-3"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="url"
                value={newPostUrl}
                onChange={(e) => setNewPostUrl(e.target.value)}
                placeholder="https://x.com/yourhandle/status/..."
                className="rounded-lg border border-[#1E293B] bg-[#0E1525] px-2.5 py-1.5 text-xs text-slate-100 sm:col-span-2"
              />
              <select
                value={newPostTrack}
                onChange={(e) =>
                  setNewPostTrack(e.target.value as TrackId | "all")
                }
                className="rounded-lg border border-[#1E293B] bg-[#0E1525] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="all">All 3 Tracks</option>
                <option value="main">Main Bounty</option>
                <option value="multihopper">MultiHopper</option>
                <option value="acedatacloud">Ace Data Cloud</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              placeholder="Paste X post text including @OOBEonSol @SteveCapitalOS @Multihopper @acedatacloud..."
              className="w-full rounded-lg border border-[#1E293B] bg-[#0E1525] px-2.5 py-1.5 text-xs text-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span
                  className={`font-mono ${
                    newPostContent.length > MAX_TWEET_CHARS
                      ? "text-rose-400"
                      : "text-slate-400"
                  }`}
                >
                  {newPostContent.length}/{MAX_TWEET_CHARS} chars
                </span>
                {draftDetectedHandles.map((h) => (
                  <span
                    key={h}
                    className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-emerald-300"
                  >
                    {h}
                  </span>
                ))}
              </div>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add X Post</span>
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {socialPosts.map((post) => {
              const matched = detectMentionedHandles(post.content);
              return (
                <div
                  key={post.id}
                  className="rounded-xl border border-[#1E293B] bg-[#090F1B] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral">{post.track}</Badge>
                      {post.isDemo ? <Badge tone="amber">Demo</Badge> : null}
                      {matched.map((h) => (
                        <span
                          key={h}
                          className="rounded bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete social post ${post.id}`}
                      onClick={() =>
                        setSocialPosts((prev) =>
                          prev.filter((item) => item.id !== post.id)
                        )
                      }
                      className="cursor-pointer rounded p-1 text-slate-500 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-slate-200">{post.content}</p>
                  {post.url ? (
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                    >
                      <span>{post.url}</span>
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Step 5: Export Generator */}
      <Card accent="emerald">
        <CardHeader
          title="5. Generate Verified Superteam Earn Submission Bundle"
          subtitle="Builds SUBMISSION.md + evidence-bundle.json via POST /api/evidence/export with live track readiness scorecards."
          badge={<Badge tone="emerald">POST /api/evidence/export</Badge>}
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="block text-xs">
            <span className="mb-1 block text-[#94A3B8]">
              GitHub Repo URL (optional, https://)
            </span>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/you/aegisflow"
              className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 text-xs text-slate-100"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block text-[#94A3B8]">
              Live App URL (optional, https://)
            </span>
            <input
              type="url"
              value={liveAppUrl}
              onChange={(e) => setLiveAppUrl(e.target.value)}
              placeholder="https://aegisflow.vercel.app"
              className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 text-xs text-slate-100"
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block text-[#94A3B8]">
              Steve Arena Profile URL (optional)
            </span>
            <input
              type="url"
              value={steveArenaUrl}
              onChange={(e) => setSteveArenaUrl(e.target.value)}
              placeholder="https://steve.oobeprotocol.ai/..."
              className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 text-xs text-slate-100"
            />
          </label>
        </div>

        <label className="mt-3 block text-xs">
          <span className="mb-1 block text-[#94A3B8]">
            Reviewer Notes (optional)
          </span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Highlight any live Ace briefing outputs, videos, or Arena milestone notes..."
            className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-3 py-2 text-xs text-slate-100"
          />
        </label>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportLoading}
            onClick={handleExportEvidence}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/15 hover:bg-emerald-400 disabled:opacity-60"
          >
            {exportLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span>Build SUBMISSION.md &amp; Evidence Bundle</span>
          </button>

          {exportResult ? (
            <>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "SUBMISSION.md",
                    exportResult.submissionMarkdown,
                    "text/markdown;charset=utf-8"
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download SUBMISSION.md</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "evidence-bundle.json",
                    exportResult.bundleJson,
                    "application/json"
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/12 px-3.5 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download evidence-bundle.json</span>
              </button>
            </>
          ) : null}
        </div>

        {exportError ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-200"
          >
            {exportError}
          </div>
        ) : null}

        {exportResult ? (
          <div className="mt-6 space-y-5 border-t border-[#1E293B] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <span className="text-sm font-semibold text-[#F1F5F9]">
                  Export Ready — Overall Readiness:{" "}
                  <span className="font-mono text-emerald-400">
                    {exportResult.overallReadinessScore}%
                  </span>
                </span>
              </div>
              {exportResult.isDemoData ? (
                <Badge tone="amber" dot>
                  Contains Demo Sample Data
                </Badge>
              ) : (
                <Badge tone="emerald" dot>
                  Live Mainnet Proofs
                </Badge>
              )}
            </div>

            {exportResult.warnings.length > 0 ? (
              <div className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-xs text-amber-200">
                {exportResult.warnings.map((w, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            ) : null}

            <TrackReadinessGrid
              tracks={exportResult.tracks}
              isDemo={exportResult.isDemoData}
            />

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("markdown")}
                    className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium ${
                      previewTab === "markdown"
                        ? "bg-emerald-500/20 text-emerald-200"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    SUBMISSION.md Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab("json")}
                    className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium ${
                      previewTab === "json"
                        ? "bg-cyan-500/20 text-cyan-200"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    evidence-bundle.json Preview
                  </button>
                </div>

                <CopyButton
                  text={
                    previewTab === "markdown"
                      ? exportResult.submissionMarkdown
                      : exportResult.bundleJson
                  }
                  label={
                    previewTab === "markdown" ? "Copy Markdown" : "Copy JSON"
                  }
                  variant={previewTab === "markdown" ? "emerald" : "cyan"}
                  size="xs"
                />
              </div>

              <pre className="max-h-[420px] overflow-auto rounded-xl border border-[#1E293B] bg-[#070B12] p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-200">
                {previewTab === "markdown"
                  ? exportResult.submissionMarkdown
                  : exportResult.bundleJson}
              </pre>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
