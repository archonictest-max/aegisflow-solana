"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Download,
  MessageSquareText,
  RotateCcw,
} from "lucide-react";
import { ModeBanner } from "@/components/layout/ModeBanner";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { DownloadDiagramPngButton } from "@/components/ui/DownloadDiagramPngButton";
import { downloadTextFile } from "@/components/shared/download";
import {
  readStoredPlaybookDays,
  writeStoredPlaybookDays,
} from "@/components/shared/storage";
import { MAX_TWEET_CHARS, type TrackId } from "@/lib/types";
import {
  ARENA_PLAYBOOK_DAYS,
  STEVE_CAPITAL_BLUEPRINTS,
  X_THREAD_PRESETS,
} from "@/lib/presets";
import { detectMentionedHandles } from "@/lib/evidence/exporter";

type HubTab = "playbook" | "blueprints" | "threads";

function trackTone(track: TrackId): BadgeTone {
  if (track === "main") return "emerald";
  if (track === "multihopper") return "cyan";
  return "violet";
}

function trackLabel(track: TrackId): string {
  if (track === "main") return "Main";
  if (track === "multihopper") return "MultiHopper";
  return "Ace Cloud";
}

export function PlaybookHub() {
  const [activeTab, setActiveTab] = useState<HubTab>("playbook");
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [trackFilter, setTrackFilter] = useState<TrackId | "all">("all");
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    () => STEVE_CAPITAL_BLUEPRINTS[0]?.id ?? "commander"
  );
  const [blueprintView, setBlueprintView] = useState<"json" | "prompt">("json");

  // Load persisted checklist days safely after mount
  useEffect(() => {
    setCompletedDays(readStoredPlaybookDays());
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    writeStoredPlaybookDays(completedDays);
  }, [completedDays, storageReady]);

  const filteredDays = useMemo(() => {
    if (trackFilter === "all") return ARENA_PLAYBOOK_DAYS;
    return ARENA_PLAYBOOK_DAYS.filter((d) => d.tracks.includes(trackFilter));
  }, [trackFilter]);

  const progressPct = Math.round(
    (completedDays.length / Math.max(1, ARENA_PLAYBOOK_DAYS.length)) * 100
  );

  const activeBlueprint = useMemo(
    () =>
      STEVE_CAPITAL_BLUEPRINTS.find((b) => b.id === selectedBlueprintId) ??
      STEVE_CAPITAL_BLUEPRINTS[0],
    [selectedBlueprintId]
  );

  function toggleDay(day: number) {
    setCompletedDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b)
    );
  }

  return (
    <div className="space-y-6">
      <ModeBanner
        mode="demo"
        compact
        message="Live deployment kit & 18-day execution schedule (Dec 6 → Dec 24, 2026). All configs use safe placeholders — zero real API keys or private keys."
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F1F5F9] sm:text-2xl">
            Steve Capital Deploy Kit, Playbook &amp; X Threads
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            Step-by-step 18-day Arena checklist, copy-paste multi-agent configs
            &amp; prompts, and 280-char validated X showcase threads.
          </p>
        </div>

        {/* Section Tabs */}
        <div
          className="inline-flex flex-wrap rounded-xl border border-[#1E293B] bg-[#090F1B] p-1"
          role="tablist"
          aria-label="Playbook hub sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "playbook"}
            onClick={() => setActiveTab("playbook")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "playbook"
                ? "bg-emerald-500/20 text-emerald-200"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <CalendarCheck2 className="h-3.5 w-3.5" />
            <span>18-Day Checklist</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "blueprints"}
            onClick={() => setActiveTab("blueprints")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "blueprints"
                ? "bg-cyan-500/20 text-cyan-200"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Agent Configs</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "threads"}
            onClick={() => setActiveTab("threads")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "threads"
                ? "bg-violet-500/20 text-violet-200"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>X Threads</span>
          </button>
        </div>
      </div>

      {/* TAB 1: 18-Day Interactive Playbook */}
      {activeTab === "playbook" ? (
        <div className="space-y-5">
          <Card accent="emerald">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F1F5F9]">
                  18-Day Arena Consistency Progress
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Saved automatically in browser <code>localStorage</code>.
                  Consistent daily genuine activity maximizes XP breadth on a
                  lean 20–50 USDC budget.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                  {completedDays.length} / {ARENA_PLAYBOOK_DAYS.length}
                  <span className="ml-1.5 text-xs font-normal text-[#94A3B8]">
                    ({progressPct}%)
                  </span>
                </span>
                {completedDays.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setCompletedDays([])}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-[#1E293B] bg-[#070B12]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-[#94A3B8]">Filter track:</span>
              {(["all", "main", "multihopper", "acedatacloud"] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTrackFilter(t)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      trackFilter === t
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                        : "border-[#1E293B] bg-[#090F1B] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {t === "all"
                      ? `All (${ARENA_PLAYBOOK_DAYS.length})`
                      : trackLabel(t)}
                  </button>
                )
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredDays.map((item) => {
              const done = completedDays.includes(item.day);
              return (
                <div
                  key={item.day}
                  className={`rounded-xl border p-4 transition-colors ${
                    done
                      ? "border-emerald-500/35 bg-emerald-500/8"
                      : "surface-card hover:border-[#2C3B52]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleDay(item.day)}
                      className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left"
                    >
                      {done ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-emerald-300">
                            DAY {item.day}
                          </span>
                          <span className="font-mono text-[10px] text-[#64748B]">
                            {item.date}
                          </span>
                        </div>
                        <h3
                          className={`mt-0.5 text-sm font-semibold ${
                            done
                              ? "text-emerald-100 line-through opacity-80"
                              : "text-[#F1F5F9]"
                          }`}
                        >
                          {item.title}
                        </h3>
                      </div>
                    </button>
                    <span className="shrink-0 rounded-md border border-[#1E293B] bg-[#090F1B] px-2 py-0.5 font-mono text-[10px] text-amber-200">
                      Est. {item.estimatedFeeUsd}
                    </span>
                  </div>

                  <p className="mt-2 pl-7 text-xs text-[#94A3B8]">
                    {item.focus}
                  </p>

                  <ul className="mt-2.5 space-y-1 pl-7 text-xs text-slate-300">
                    {item.actions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B]/80 pt-2.5 pl-7">
                    <div className="flex flex-wrap gap-1">
                      {item.tracks.map((tr) => (
                        <Badge key={tr} tone={trackTone(tr)}>
                          {trackLabel(tr)}
                        </Badge>
                      ))}
                    </div>
                    <span className="text-[10px] text-[#64748B]">
                      {item.deliverables}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* TAB 2: Steve Capital Agent Configs & Prompts */}
      {activeTab === "blueprints" && activeBlueprint ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {STEVE_CAPITAL_BLUEPRINTS.map((bp) => {
              const active = bp.id === activeBlueprint.id;
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => {
                    setSelectedBlueprintId(bp.id);
                    if (!bp.promptText) setBlueprintView("json");
                  }}
                  className={`w-full cursor-pointer rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? "border-cyan-400/50 bg-cyan-500/12"
                      : "border-[#1E293B] bg-[#0E1525] hover:border-slate-600"
                  }`}
                >
                  <div className="text-sm font-semibold text-[#F1F5F9]">
                    {bp.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-cyan-300">
                    {bp.role}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                    {bp.summary}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {bp.protocolScope.map((proto) => (
                      <span
                        key={proto}
                        className="rounded border border-[#1E293B] bg-[#090F1B] px-1.5 py-0.5 font-mono text-[9px] text-slate-300 uppercase"
                      >
                        {proto}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <Card accent="cyan" className="lg:col-span-8">
            <CardHeader
              title={activeBlueprint.name}
              subtitle={activeBlueprint.summary}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {activeBlueprint.promptText ? (
                    <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#070B12] p-0.5">
                      <button
                        type="button"
                        onClick={() => setBlueprintView("json")}
                        className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium ${
                          blueprintView === "json"
                            ? "bg-cyan-500/20 text-cyan-200"
                            : "text-[#94A3B8]"
                        }`}
                      >
                        Config JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlueprintView("prompt")}
                        className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium ${
                          blueprintView === "prompt"
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "text-[#94A3B8]"
                        }`}
                      >
                        System Prompt
                      </button>
                    </div>
                  ) : null}

                  <CopyButton
                    text={
                      blueprintView === "prompt" && activeBlueprint.promptText
                        ? activeBlueprint.promptText
                        : activeBlueprint.configJson
                    }
                    label="Copy"
                    variant="cyan"
                    size="xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const isPrompt =
                        blueprintView === "prompt" && activeBlueprint.promptText;
                      downloadTextFile(
                        `${activeBlueprint.id}.${isPrompt ? "md" : "json"}`,
                        isPrompt
                          ? activeBlueprint.promptText ?? ""
                          : activeBlueprint.configJson,
                        isPrompt ? "text/markdown" : "application/json"
                      );
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090F1B] px-2.5 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                  >
                    <Download className="h-3 w-3" />
                    <span>Download</span>
                  </button>
                </div>
              }
            />

            <pre className="max-h-[540px] overflow-auto rounded-xl border border-[#1E293B] bg-[#070B12] p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-cyan-100/90">
              {blueprintView === "prompt" && activeBlueprint.promptText
                ? activeBlueprint.promptText
                : activeBlueprint.configJson}
            </pre>
          </Card>
        </div>
      ) : null}

      {/* TAB 3: X Threads with Live 280-Char Counter */}
      {activeTab === "threads" ? (
        <div className="space-y-5">
          {/* X Media Upload Helper Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/30 bg-violet-500/8 px-4 py-3">
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-semibold text-violet-100">
                Attach the 16:9 Architecture Visual to Tweet 1
              </div>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                X / Twitter rejects raw <code>.svg</code> uploads — export a
                crisp dark-background <code>1600×900</code> PNG rendered
                directly from <code>aegisflow-architecture.svg</code>.
              </p>
            </div>
            <DownloadDiagramPngButton
              label="Download X-Ready PNG (1600×900)"
              variant="violet"
              size="sm"
            />
          </div>

          {X_THREAD_PRESETS.map((thread) => {
            const fullText = thread.tweets
              .map((t, i) => `${i + 1}/${thread.tweets.length}\n${t}`)
              .join("\n\n---\n\n");
            const combinedMentions = detectMentionedHandles(
              thread.tweets.join(" ")
            );
            const allUnderLimit = thread.tweets.every(
              (t) => t.length <= MAX_TWEET_CHARS
            );

            return (
              <Card key={thread.id} accent="violet">
                <CardHeader
                  title={thread.title}
                  subtitle={`${thread.tweets.length} tweets · Every post verified for X's ${MAX_TWEET_CHARS}-character limit`}
                  badge={
                    <div className="flex flex-wrap gap-1.5">
                      {thread.tracks.map((tr) => (
                        <Badge key={tr} tone={trackTone(tr)}>
                          {trackLabel(tr)}
                        </Badge>
                      ))}
                      <Badge tone={allUnderLimit ? "emerald" : "rose"}>
                        {allUnderLimit ? "All ≤ 280 chars" : "Over 280 limit"}
                      </Badge>
                    </div>
                  }
                  action={
                    <CopyButton
                      text={fullText}
                      label="Copy Full Thread"
                      variant="violet"
                      size="xs"
                    />
                  }
                />

                <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[#94A3B8]">Required tags:</span>
                  {thread.requiredHandles.map((handle) => {
                    const present = combinedMentions.includes(handle);
                    return (
                      <Badge
                        key={handle}
                        tone={present ? "emerald" : "rose"}
                        dot
                      >
                        {handle}
                      </Badge>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {thread.tweets.map((tweet, idx) => {
                    const count = tweet.length;
                    const ok = count <= MAX_TWEET_CHARS;
                    return (
                      <div
                        key={idx}
                        className="flex flex-col justify-between rounded-xl border border-[#1E293B] bg-[#090F1B] p-3.5"
                      >
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold text-violet-300">
                              TWEET {idx + 1} / {thread.tweets.length}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                                ok
                                  ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-300"
                                  : "border-rose-500/45 bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {count} / {MAX_TWEET_CHARS}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
                            {tweet}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#1E293B] pt-2.5">
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${
                                ok ? "bg-emerald-500" : "bg-rose-500"
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((count / MAX_TWEET_CHARS) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                          <CopyButton
                            text={tweet}
                            label="Copy Tweet"
                            size="xs"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
