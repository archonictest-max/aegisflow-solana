"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileText,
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
import { Badge } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { TrackReadinessGrid } from "@/components/overview/TrackReadinessGrid";
import { downloadTextFile } from "@/components/shared/download";
import { readStoredAceReceipts } from "@/components/shared/storage";
import {
  MAX_TWEET_CHARS,
  MAX_TX_VERIFY_BATCH,
  REQUIRED_X_HANDLES,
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
  const [notes, setNotes] = useState("");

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
