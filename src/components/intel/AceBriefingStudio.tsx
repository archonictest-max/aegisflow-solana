"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Download,
  FileAudio,
  Film,
  ImageIcon,
  Loader2,
  Newspaper,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { MetricTile } from "@/components/ui/MetricTile";
import { downloadTextFile } from "@/components/shared/download";
import {
  readStoredAceReceipts,
  writeStoredAceReceipts,
} from "@/components/shared/storage";
import {
  ACE_MCP_ENDPOINTS,
  MIN_ACE_PAID_REQUESTS,
  type AceBriefingRunResponse,
  type AceFundingSource,
  type AceReceiptStatus,
  type AceRequestReceipt,
  type AceServiceType,
} from "@/lib/types";
import { DEMO_ACE_RECEIPTS } from "@/lib/presets";
import { ACE_BRIEFING_STEPS, evaluateAceQualification } from "@/lib/ace/pipeline";

function serviceIcon(service: AceServiceType) {
  switch (service) {
    case "serp_search":
      return <Search className="h-4 w-4 text-violet-300" />;
    case "serp_news":
      return <Newspaper className="h-4 w-4 text-cyan-300" />;
    case "image_gen":
      return <ImageIcon className="h-4 w-4 text-emerald-300" />;
    case "voice_audio":
      return <FileAudio className="h-4 w-4 text-amber-300" />;
    case "video_gen":
      return <Film className="h-4 w-4 text-rose-300" />;
    case "platform_audit":
      return <ShieldCheck className="h-4 w-4 text-slate-300" />;
  }
}

function defaultEndpointForService(service: AceServiceType): string {
  switch (service) {
    case "serp_search":
    case "serp_news":
      return ACE_MCP_ENDPOINTS.serp;
    case "image_gen":
      return ACE_MCP_ENDPOINTS.flux;
    case "voice_audio":
      return ACE_MCP_ENDPOINTS.suno;
    case "video_gen":
      return ACE_MCP_ENDPOINTS.seedance;
    case "platform_audit":
      return ACE_MCP_ENDPOINTS.platform;
  }
}

function normalizePrompt(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function AceBriefingStudio() {
  const [receipts, setReceipts] = useState<AceRequestReceipt[]>(
    () => DEMO_ACE_RECEIPTS
  );
  const [storageReady, setStorageReady] = useState(false);
  const [previewResponse, setPreviewResponse] =
    useState<AceBriefingRunResponse | null>(null);
  const [runningStepId, setRunningStepId] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  // Form state for custom paid-receipt logger
  const [service, setService] = useState<AceServiceType>("serp_search");
  const [toolName, setToolName] = useState<string>("serp_google_search");
  const [promptSummary, setPromptSummary] = useState<string>("");
  const [fundingSource, setFundingSource] =
    useState<AceFundingSource>("paid_credits");
  const [creditsCharged, setCreditsCharged] = useState<string>("0.12");
  const [status, setStatus] = useState<AceReceiptStatus>("success");
  const [requestId, setRequestId] = useState<string>("");
  const [outputSummary, setOutputSummary] = useState<string>("");

  // Load persisted receipts after mount (hydration-safe)
  useEffect(() => {
    const stored = readStoredAceReceipts();
    if (stored && stored.length > 0) {
      setReceipts(stored);
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    writeStoredAceReceipts(receipts);
  }, [receipts, storageReady]);

  const qualification = useMemo(
    () => evaluateAceQualification(receipts),
    [receipts]
  );

  const isDuplicateDraft = useMemo(() => {
    const candidate = normalizePrompt(promptSummary);
    if (!candidate) return false;
    return receipts.some((r) => normalizePrompt(r.promptSummary) === candidate);
  }, [promptSummary, receipts]);

  const progressPct = Math.min(
    100,
    Math.round(
      (qualification.qualifyingPaidCount /
        Math.max(1, qualification.requiredPaidCount)) *
        100
    )
  );

  const hasDemoReceipts = receipts.some((r) => r.isDemo);

  async function triggerDryRun(stepIds?: string[]) {
    setApiError(null);
    setRunningStepId(stepIds && stepIds.length === 1 ? stepIds[0] : "all");
    try {
      const res = await fetch("/api/ace/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "dry_run",
          stepIds,
          confirmPaidSpend: false,
          regime: "balanced",
          capitalUsdc: 30,
          marketContext:
            "Solana DeFi micro-treasury weekly briefing (Kamino + MultiHopper)",
        }),
      });
      const data = (await res.json()) as
        | AceBriefingRunResponse
        | { error?: string; message?: string };
      if (!res.ok) {
        setApiError(
          "message" in data && data.message
            ? data.message
            : "Failed to run Ace dry-run preview."
        );
        return;
      }
      setPreviewResponse(data as AceBriefingRunResponse);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Network error calling API route."
      );
    } finally {
      setRunningStepId(null);
    }
  }

  function handleAddReceipt(event: FormEvent) {
    event.preventDefault();
    const trimmedPrompt = promptSummary.trim();
    if (!trimmedPrompt) return;

    const newReceipt: AceRequestReceipt = {
      id: `ace-manual-${Date.now()}`,
      stepIndex: receipts.length + 1,
      service,
      mcpServerUrl: defaultEndpointForService(service),
      toolName: toolName.trim() || service,
      promptSummary: trimmedPrompt,
      fundingSource,
      creditsCharged: Math.max(0, Number(creditsCharged) || 0),
      status,
      requestId: requestId.trim() || undefined,
      timestampIso: new Date().toISOString(),
      outputSummary: outputSummary.trim() || undefined,
      isDemo: false,
    };

    setReceipts((prev) => [newReceipt, ...prev]);
    setPromptSummary("");
    setRequestId("");
    setOutputSummary("");
  }

  function removeReceipt(id: string) {
    setReceipts((prev) => prev.filter((item) => item.id !== id));
  }

  function loadDemoDataset() {
    setReceipts(DEMO_ACE_RECEIPTS);
  }

  function clearReceipts() {
    setReceipts([]);
  }

  return (
    <div className="space-y-6">
      <ModeBanner
        mode={hasDemoReceipts ? "demo" : "live"}
        compact
        message={
          hasDemoReceipts
            ? "Showing 6 synthetic demo paid receipts for preview. Replace with your real purchased-credit Ace MCP receipts below before exporting SUBMISSION.md."
            : "Showing user-logged Ace Data Cloud receipts saved locally in browser storage. Ready to sync directly into /verify."
        }
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F1F5F9] sm:text-2xl">
            Ace Data Cloud 6-Step Intel Studio
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            Full multimedia autonomous treasury briefing pipeline targeting the{" "}
            <span className="font-mono text-violet-300">
              $125 Ace Data Cloud Track
            </span>{" "}
            (1st place: 75 USDC · 2nd: $50 Ace AI credits).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={runningStepId !== null}
            onClick={() => triggerDryRun(undefined)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-violet-400/50 bg-violet-500/20 px-4 py-2 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-500/30 disabled:opacity-60"
          >
            {runningStepId === "all" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>Preview Full Pipeline (Dry-Run)</span>
          </button>
          <Link
            href="/verify"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E293B] bg-[#0E1525] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/40"
          >
            <span>Sync to Verifier</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Prominent Qualification Progress Bar */}
      <Card accent="violet">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#F1F5F9] sm:text-base">
                Paid Credit Qualification Tracker
              </h2>
              <Badge
                tone={qualification.qualified ? "emerald" : "amber"}
                dot
              >
                {qualification.qualified
                  ? hasDemoReceipts
                    ? "QUALIFIED (DEMO RECEIPTS)"
                    : "QUALIFIED (PAID)"
                  : `NEED ${Math.max(
                      0,
                      MIN_ACE_PAID_REQUESTS - qualification.qualifyingPaidCount
                    )} MORE PAID`}
              </Badge>
              <Badge tone="rose">Free Trial Credits Excluded</Badge>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Bounty rule: requires at least{" "}
              <strong className="text-slate-200">
                5 distinct successful paid service requests
              </strong>{" "}
              using purchased Ace credits. Spending more alone does not improve
              ranking — workflow creativity &amp; depth win!
            </p>
          </div>
          <div className="text-right">
            <div className="font-mono text-2xl font-bold text-violet-300 tabular-nums">
              {qualification.qualifyingPaidCount}{" "}
              <span className="text-sm font-normal text-slate-500">
                / {qualification.requiredPaidCount}
              </span>
            </div>
            <div className="text-[10px] text-[#64748B]">
              paid distinct requests
            </div>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full border border-[#1E293B] bg-[#070B12]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              qualification.qualified
                ? "bg-gradient-to-r from-violet-500 to-emerald-400"
                : "bg-violet-500"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <MetricTile
            label="Paid Credits Used"
            value={qualification.totalPaidCreditsCharged.toFixed(2)}
            sublabel={`${qualification.distinctServicesUsed.length} distinct services`}
            tone="violet"
            icon={<CreditCard className="h-3.5 w-3.5" />}
          />
          <MetricTile
            label="Excluded: Trial"
            value={String(qualification.excludedFreeTrialCount)}
            sublabel="free_trial ignored"
            tone={qualification.excludedFreeTrialCount > 0 ? "amber" : "default"}
          />
          <MetricTile
            label="Excluded: Duplicate"
            value={String(qualification.excludedDuplicatePromptCount)}
            sublabel="Anti-spam guard"
            tone={
              qualification.excludedDuplicatePromptCount > 0 ? "rose" : "default"
            }
          />
          <MetricTile
            label="Excluded: Non-Success"
            value={String(qualification.excludedNonSuccessCount)}
            sublabel="dry_run / pending / failed"
            tone="default"
          />
        </div>
      </Card>

      {/* Dry-run API Output Banner */}
      {apiError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <strong>API Error:</strong> {apiError}
        </div>
      ) : null}

      {previewResponse ? (
        <Card accent="cyan">
          <CardHeader
            title="Live API Dry-Run Preview Result"
            subtitle={`POST /api/ace/briefing · executed at ${previewResponse.executedAtIso} · zero credits charged`}
            badge={
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="cyan">{previewResponse.mode.toUpperCase()}</Badge>
                <Badge
                  tone={
                    previewResponse.liveTokenConfigured ? "emerald" : "amber"
                  }
                >
                  {previewResponse.liveTokenConfigured
                    ? "Server Token Ready"
                    : "No Server Token (Dry-Run Safe)"}
                </Badge>
              </div>
            }
            action={
              <button
                type="button"
                onClick={() => setPreviewResponse(null)}
                className="cursor-pointer rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
              >
                Dismiss
              </button>
            }
          />
          <div className="mb-3 flex flex-wrap items-center gap-4 rounded-xl border border-[#1E293B] bg-[#090F1B] p-3 text-xs">
            <div>
              <span className="text-[#94A3B8]">Derived Sentiment: </span>
              <span className="font-mono font-semibold text-violet-300 tabular-nums">
                {previewResponse.derivedSentimentScore > 0
                  ? `+${previewResponse.derivedSentimentScore}`
                  : previewResponse.derivedSentimentScore}
              </span>
            </div>
            <div>
              <span className="text-[#94A3B8]">Recommended Regime: </span>
              <span className="font-mono font-semibold text-emerald-300 uppercase">
                {previewResponse.recommendedRegime}
              </span>
            </div>
            <div>
              <span className="text-[#94A3B8]">Simulated Steps: </span>
              <span className="font-mono text-slate-200 tabular-nums">
                {previewResponse.receipts.length}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {previewResponse.receipts.map((rec) => (
              <div
                key={rec.id}
                className="rounded-lg border border-[#1E293B] bg-[#070B12] p-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-violet-200">
                    Step {rec.stepIndex} · {rec.toolName}
                  </span>
                  <Badge tone="neutral">{rec.status}</Badge>
                </div>
                <p className="mt-1 text-slate-300">
                  {rec.outputSummary ?? rec.promptSummary}
                </p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* 6-Step Paid MCP Card Deck */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#F1F5F9]">
            AegisIntel Briefing Pipeline ({ACE_BRIEFING_STEPS.length} Steps)
          </h2>
          <span className="text-xs text-[#94A3B8]">
            Copy prompt templates directly into Steve Capital&apos;s Ace Data
            Cloud MCP Workspace
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ACE_BRIEFING_STEPS.map((step) => {
            const isRunning = runningStepId === step.id;
            return (
              <Card
                key={step.id}
                padding="md"
                className="flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#090F1B]">
                        {serviceIcon(step.service)}
                      </span>
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] text-violet-300">
                          STEP {step.stepIndex} · {step.service.toUpperCase()}
                        </div>
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          {step.title}
                        </h3>
                      </div>
                    </div>
                    <Badge
                      tone={step.requiredForQualification ? "violet" : "neutral"}
                    >
                      {step.requiredForQualification ? "Core" : "Audit"}
                    </Badge>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#94A3B8]">
                    {step.purpose}
                  </p>

                  <div className="mt-3 space-y-1.5 rounded-lg border border-[#1E293B] bg-[#090F1B] p-2.5 font-mono text-[10px]">
                    <div className="truncate text-cyan-200" title={step.mcpServerUrl}>
                      {step.mcpServerUrl}
                    </div>
                    <div className="flex items-center justify-between text-[#94A3B8]">
                      <span>tool: {step.toolName}</span>
                      <span className="text-violet-300 tabular-nums">
                        ~{step.estimatedCredits.toFixed(2)} cr
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 text-[11px] text-slate-300">
                    <span className="text-[#64748B]">Artifact: </span>
                    {step.expectedArtifact}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B] pt-3">
                  <CopyButton
                    text={step.promptTemplate}
                    label="Copy Prompt"
                    size="xs"
                    variant="violet"
                  />
                  <button
                    type="button"
                    disabled={runningStepId !== null}
                    onClick={() => triggerDryRun([step.id])}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-violet-200 disabled:opacity-50"
                  >
                    {isRunning ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-violet-400" />
                    )}
                    <span>Dry-Run</span>
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Custom Paid-Receipt Logger & Ledger */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader
            title="Log Paid Ace Request Receipt"
            subtitle="Persisted automatically in browser localStorage and syncable into /verify."
          />

          <form onSubmit={handleAddReceipt} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Service</span>
                <select
                  value={service}
                  onChange={(e) => {
                    const next = e.target.value as AceServiceType;
                    setService(next);
                    const match = ACE_BRIEFING_STEPS.find(
                      (s) => s.service === next
                    );
                    if (match) setToolName(match.toolName);
                  }}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="serp_search">SERP Google Search</option>
                  <option value="serp_news">SERP Google News</option>
                  <option value="image_gen">Image Generation (Flux/Seedream)</option>
                  <option value="voice_audio">Voice / Audio (Suno/TTS)</option>
                  <option value="video_gen">Video Gen (Seedance/Veo)</option>
                  <option value="platform_audit">Platform Usage Audit</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Tool Name</span>
                <input
                  type="text"
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  placeholder="serp_google_search"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="mb-1 block text-[#94A3B8]">
                Distinct Prompt Summary
              </span>
              <textarea
                rows={2}
                required
                value={promptSummary}
                onChange={(e) => setPromptSummary(e.target.value)}
                placeholder="e.g. Solana Kamino USDC APY & protocol audit risk news Dec 2026"
                className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-2 text-xs text-slate-100"
              />
            </label>

            {isDuplicateDraft ? (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/12 p-2.5 text-[11px] text-rose-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>Duplicate prompt warning:</strong> This exact prompt
                  already exists in your ledger. Ace Data Cloud excludes
                  repetitive/duplicate requests!
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-3 gap-2.5">
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Funding</span>
                <select
                  value={fundingSource}
                  onChange={(e) =>
                    setFundingSource(e.target.value as AceFundingSource)
                  }
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2 py-2 text-xs text-slate-100"
                >
                  <option value="paid_credits">Paid Credits</option>
                  <option value="free_trial">Free Trial</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AceReceiptStatus)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2 py-2 text-xs text-slate-100"
                >
                  <option value="success">Success</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="dry_run">Dry-Run</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">Credits</span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={creditsCharged}
                  onChange={(e) => setCreditsCharged(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2 py-2 font-mono text-xs text-slate-100"
                />
              </label>
            </div>

            {fundingSource === "free_trial" ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Free trial credits are logged for transparency but{" "}
                  <strong>do not count</strong> toward the 5-request minimum.
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  Ace Request ID (optional)
                </span>
                <input
                  type="text"
                  value={requestId}
                  onChange={(e) => setRequestId(e.target.value)}
                  placeholder="req_01J..."
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block text-[#94A3B8]">
                  Output Summary (optional)
                </span>
                <input
                  type="text"
                  value={outputSummary}
                  onChange={(e) => setOutputSummary(e.target.value)}
                  placeholder="Generated 16:9 briefing PNG"
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1.5 text-xs text-slate-100"
                />
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Receipt to Ledger</span>
            </button>
          </form>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader
            title={`Recorded Receipts Ledger (${receipts.length})`}
            subtitle="Green check marks indicate receipts counted by evaluateAceQualification()."
            action={
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={loadDemoDataset}
                  className="cursor-pointer rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] text-slate-200 hover:border-violet-500/40"
                >
                  Load Demo (6)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      "aegisflow-ace-receipts.json",
                      JSON.stringify(receipts, null, 2),
                      "application/json"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                >
                  <Download className="h-3 w-3" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={clearReceipts}
                  className="cursor-pointer rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20"
                >
                  Clear
                </button>
              </div>
            }
          />

          {receipts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#1E293B] bg-[#090F1B] px-4 py-10 text-center text-xs text-[#94A3B8]">
              No Ace receipts recorded yet. Log your first purchased-credit call
              on the left, or click <strong>Load Demo (6)</strong> to preview.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {receipts.map((rec) => {
                const counts = qualification.qualifyingReceiptIds.includes(
                  rec.id
                );
                const isDup = qualification.duplicateReceiptIds.includes(rec.id);
                return (
                  <div
                    key={rec.id}
                    className={`rounded-xl border p-3 text-xs ${
                      counts
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : isDup
                        ? "border-rose-500/35 bg-rose-500/8"
                        : "border-[#1E293B] bg-[#090F1B]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {counts ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                        )}
                        <span className="font-mono text-[11px] font-semibold text-[#F1F5F9]">
                          {rec.toolName}
                        </span>
                        <Badge
                          tone={
                            rec.fundingSource === "paid_credits"
                              ? "violet"
                              : "amber"
                          }
                        >
                          {rec.fundingSource === "paid_credits"
                            ? "Paid"
                            : "Free Trial"}
                        </Badge>
                        {rec.isDemo ? (
                          <Badge tone="neutral">Demo</Badge>
                        ) : null}
                        {isDup ? (
                          <Badge tone="rose">Duplicate Prompt</Badge>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                          {rec.creditsCharged.toFixed(2)} cr
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove receipt ${rec.id}`}
                          onClick={() => removeReceipt(rec.id)}
                          className="cursor-pointer rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-1.5 text-slate-200">{rec.promptSummary}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#64748B]">
                      <span>status: {rec.status}</span>
                      {rec.requestId ? <span>id: {rec.requestId}</span> : null}
                      <span>{rec.timestampIso.slice(0, 10)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
