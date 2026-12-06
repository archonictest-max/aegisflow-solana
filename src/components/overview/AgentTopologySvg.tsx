"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, GitBranch, Sparkles, Coins } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { MandatePolicy } from "@/lib/types";
import { formatBps, formatSol, formatUsdc } from "@/lib/format";

type AgentNodeId = "commander" | "yield" | "router" | "intel";

interface AgentSpec {
  id: AgentNodeId;
  name: string;
  role: string;
  tier: string;
  tone: "emerald" | "cyan" | "violet";
  strokeHex: string;
  fillHex: string;
  protocols: string[];
  mcpEndpoint: string;
  href: string;
  ctaLabel: string;
  summary: string;
  guardrails: (policy: MandatePolicy) => string[];
}

const AGENT_SPECS: Record<AgentNodeId, AgentSpec> = {
  commander: {
    id: "commander",
    name: "AegisFlow Commander",
    role: "Master Orchestrator & Risk Sentinel",
    tier: "Tier 0 · Policy Authority",
    tone: "emerald",
    strokeHex: "#10B981",
    fillHex: "rgba(16, 185, 129, 0.14)",
    protocols: ["kamino", "jupiter", "multihopper", "acedatacloud"],
    mcpEndpoint: "OOBE SAP MCP · Steve Capital Vault",
    href: "/mandates",
    ctaLabel: "Configure Guardrails",
    summary:
      "Holds user-approved spending mandates, adjusts Defensive / Balanced / Opportunistic market regimes from Ace Intel sentiment, enforces circuit breakers, and blocks circular or wash-like actions.",
    guardrails: (p) => [
      `Per-TX cap: ${formatUsdc(p.maxSingleTxMicroUsdc)}`,
      `Daily cap: ${formatUsdc(p.maxDailySpendMicroUsdc)}`,
      `Weekly drawdown circuit breaker: ${formatBps(p.maxWeeklyDrawdownBps)}`,
      `SOL gas floor: ${formatSol(p.minSolGasReserveLamports, 3)}`,
      `Emergency kill switch: ${p.killSwitchActive ? "ACTIVE (Halted)" : "Armed / Standby"}`,
    ],
  },
  yield: {
    id: "yield",
    name: "AegisYield",
    role: "Core Lending & Guarded Micro-DCA",
    tier: "Tier 1 · Specialist Sub-Agent",
    tone: "emerald",
    strokeHex: "#34D399",
    fillHex: "rgba(52, 211, 153, 0.12)",
    protocols: ["kamino", "jupiter", "orca", "raydium", "meteora"],
    mcpEndpoint: "OOBE SAP MCP · Solana DeFi Adapters",
    href: "/simulator",
    ctaLabel: "Open 18-Day Simulator",
    summary:
      "Deploys the core 45%–70% USDC tranche into Kamino lending vaults and executes disciplined, cooldown-enforced SOL micro-DCA legs across Jupiter, Orca, Raydium, and Meteora.",
    guardrails: (p) => [
      `Max swap slippage: ${formatBps(p.maxSlippageBps)}`,
      `Reverse-swap cooldown: ${p.reverseSwapCooldownMinutes} min (${(
        p.reverseSwapCooldownMinutes / 60
      ).toFixed(0)}h anti-wash)`,
      "Zero leverage, zero perpetuals, zero unapproved pools",
      "Conserves exact integer micro-USDC across splits",
    ],
  },
  router: {
    id: "router",
    name: "AegisRouter",
    role: "Non-Circular MultiHopper DAG Splitter",
    tier: "Tier 1 · Specialist Sub-Agent",
    tone: "cyan",
    strokeHex: "#06B6D4",
    fillHex: "rgba(6, 182, 212, 0.13)",
    protocols: ["multihopper", "magicblock"],
    mcpEndpoint: "MultiHopper MCP · Token-2022 + TRM Labs",
    href: "/router",
    ctaLabel: "Inspect DAG Router",
    summary:
      "Routes one-way treasury splits from Commander Vault into dedicated sink vaults (Yield, Gas Reserve, Cold Savings, MagicBlock Private Reserve). Rejects any cycle or historical reverse edge.",
    guardrails: (p) => [
      "Strict acyclic DAG enforced (3-color DFS + Kahn sort)",
      `Dust floor: ${formatUsdc(p.minRouteTransferMicroUsdc)} minimum`,
      `TRM Labs screening: ${p.requireTrmScreening ? "Required on every route" : "Optional"}`,
      "Multi-hop principal counted strictly ONCE (never inflated)",
    ],
  },
  intel: {
    id: "intel",
    name: "AegisIntel",
    role: "Ace Data Cloud Multimedia Analyst",
    tier: "Tier 1 · Specialist Sub-Agent",
    tone: "violet",
    strokeHex: "#8B5CF6",
    fillHex: "rgba(139, 92, 246, 0.14)",
    protocols: ["acedatacloud"],
    mcpEndpoint: "serp / flux / suno / seedance.mcp.acedata.cloud",
    href: "/intel",
    ctaLabel: "Open Intel Studio",
    summary:
      "Executes 6 distinct paid Ace Data Cloud MCP requests (macro search, protocol news, APY comparison, 16:9 infographic, narrated audio brief, promo video) and returns a deterministic sentiment signal.",
    guardrails: () => [
      "Strictly tracks purchased paid credits (trial credits excluded)",
      "Requires ≥ 5 distinct successful paid requests to qualify",
      "Duplicate prompt normalization blocks repetitive spam",
      "API token stays server-side only (never exposed to browser)",
    ],
  },
};

function AgentIcon({ id }: { id: AgentNodeId }) {
  switch (id) {
    case "commander":
      return <ShieldCheck className="h-4 w-4 text-emerald-400" />;
    case "yield":
      return <Coins className="h-4 w-4 text-emerald-300" />;
    case "router":
      return <GitBranch className="h-4 w-4 text-cyan-400" />;
    case "intel":
      return <Sparkles className="h-4 w-4 text-violet-400" />;
  }
}

export function AgentTopologySvg({ policy }: { policy: MandatePolicy }) {
  const [selected, setSelected] = useState<AgentNodeId>("commander");
  const spec = AGENT_SPECS[selected];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Interactive SVG Canvas */}
      <div className="min-w-0 rounded-xl border border-[#1E293B] bg-[#070C16] p-3 sm:p-4 xl:col-span-7">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
          <span>Click any agent node to inspect its delegated mandate</span>
          <span className="font-mono text-[10px] text-slate-500">
            1 Commander + 3 Sub-Agents · Strict One-Way DAG
          </span>
        </div>

        <svg
          viewBox="0 0 680 340"
          className="h-auto w-full select-none"
          role="img"
          aria-label="AegisFlow 4-Agent Hierarchy Diagram"
        >
          <defs>
            <marker
              id="arrow-emerald"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
            </marker>
            <marker
              id="arrow-cyan"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#06B6D4" />
            </marker>
            <marker
              id="arrow-violet"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#8B5CF6" />
            </marker>
          </defs>

          {/* Subtle background grid dots */}
          <rect
            x="0"
            y="0"
            width="680"
            height="340"
            rx="12"
            fill="#070C16"
          />

          {/* Owner Wallet Pill */}
          <g>
            <rect
              x="220"
              y="14"
              width="240"
              height="34"
              rx="17"
              fill="#0E1525"
              stroke="#334155"
              strokeWidth="1"
            />
            <text
              x="340"
              y="35"
              textAnchor="middle"
              fill="#CBD5E1"
              fontSize="11"
              fontWeight="600"
              fontFamily="monospace"
            >
              OWNER WALLET · POLICY SIGNER
            </text>
          </g>

          {/* Owner -> Commander */}
          <line
            x1="340"
            y1="48"
            x2="340"
            y2="76"
            stroke="#10B981"
            strokeWidth="1.6"
            markerEnd="url(#arrow-emerald)"
          />

          {/* Commander -> Sub-Agents Curved Edges */}
          <path
            d="M 275 148 C 200 166, 120 172, 114 202"
            fill="none"
            stroke="#10B981"
            strokeWidth={selected === "yield" ? 2.4 : 1.5}
            strokeDasharray="6 4"
            className="animate-dag-flow"
            markerEnd="url(#arrow-emerald)"
          />
          <path
            d="M 340 148 L 340 202"
            fill="none"
            stroke="#06B6D4"
            strokeWidth={selected === "router" ? 2.4 : 1.5}
            strokeDasharray="6 4"
            className="animate-dag-flow"
            markerEnd="url(#arrow-cyan)"
          />
          <path
            d="M 405 148 C 480 166, 560 172, 566 202"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth={selected === "intel" ? 2.4 : 1.5}
            strokeDasharray="6 4"
            className="animate-dag-flow"
            markerEnd="url(#arrow-violet)"
          />

          {/* Sentiment Signal Feedback (Intel -> Commander label — data only, not funds!) */}
          <path
            d="M 594 202 C 618 148, 550 108, 476 112"
            fill="none"
            stroke="#8B5CF6"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeDasharray="3 4"
            markerEnd="url(#arrow-violet)"
          />
          <text
            x="580"
            y="138"
            textAnchor="middle"
            fill="#A78BFA"
            fontSize="9"
            fontFamily="monospace"
          >
            regime signal
          </text>
          <text
            x="580"
            y="149"
            textAnchor="middle"
            fill="#64748B"
            fontSize="8"
            fontFamily="monospace"
          >
            (data only)
          </text>

          {/* Sub-Agent -> Terminal Sinks */}
          <line
            x1="114"
            y1="274"
            x2="114"
            y2="296"
            stroke="#10B981"
            strokeOpacity="0.6"
            strokeWidth="1.2"
            markerEnd="url(#arrow-emerald)"
          />
          <line
            x1="340"
            y1="274"
            x2="340"
            y2="296"
            stroke="#06B6D4"
            strokeOpacity="0.6"
            strokeWidth="1.2"
            markerEnd="url(#arrow-cyan)"
          />
          <line
            x1="566"
            y1="274"
            x2="566"
            y2="296"
            stroke="#8B5CF6"
            strokeOpacity="0.6"
            strokeWidth="1.2"
            markerEnd="url(#arrow-violet)"
          />

          {/* Commander Node */}
          <g
            onClick={() => setSelected("commander")}
            role="button"
            tabIndex={0}
            aria-label="Inspect AegisFlow Commander"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSelected("commander");
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <rect
              x="210"
              y="80"
              width="260"
              height="68"
              rx="14"
              fill={selected === "commander" ? "rgba(16, 185, 129, 0.16)" : "#0E1525"}
              stroke={selected === "commander" ? "#10B981" : "#1E293B"}
              strokeWidth={selected === "commander" ? 2.2 : 1.3}
            />
            <circle cx="232" cy="103" r="4.5" fill="#10B981" />
            <text
              x="244"
              y="107"
              fill="#F1F5F9"
              fontSize="13.5"
              fontWeight="700"
            >
              AegisFlow Commander
            </text>
            <text
              x="232"
              y="125"
              fill="#94A3B8"
              fontSize="10.5"
            >
              Master Guardrails · Regime Engine
            </text>
            <text
              x="456"
              y="107"
              textAnchor="end"
              fill="#6EE7B7"
              fontSize="9.5"
              fontFamily="monospace"
            >
              {policy.regime.toUpperCase()}
            </text>
          </g>

          {/* AegisYield Node */}
          <g
            onClick={() => setSelected("yield")}
            role="button"
            tabIndex={0}
            aria-label="Inspect AegisYield Sub-Agent"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSelected("yield");
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <rect
              x="22"
              y="206"
              width="184"
              height="68"
              rx="12"
              fill={selected === "yield" ? "rgba(16, 185, 129, 0.14)" : "#0E1525"}
              stroke={selected === "yield" ? "#10B981" : "#1E293B"}
              strokeWidth={selected === "yield" ? 2.2 : 1.2}
            />
            <circle cx="40" cy="227" r="4" fill="#34D399" />
            <text x="51" y="231" fill="#F1F5F9" fontSize="12.5" fontWeight="700">
              AegisYield
            </text>
            <text x="40" y="248" fill="#94A3B8" fontSize="9.5">
              Kamino + Jupiter / Orca
            </text>
            <text
              x="40"
              y="262"
              fill="#6EE7B7"
              fontSize="9"
              fontFamily="monospace"
            >
              Main Bounty · 250 USDC
            </text>
          </g>

          {/* AegisRouter Node */}
          <g
            onClick={() => setSelected("router")}
            role="button"
            tabIndex={0}
            aria-label="Inspect AegisRouter Sub-Agent"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSelected("router");
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <rect
              x="248"
              y="206"
              width="184"
              height="68"
              rx="12"
              fill={selected === "router" ? "rgba(6, 182, 212, 0.14)" : "#0E1525"}
              stroke={selected === "router" ? "#06B6D4" : "#1E293B"}
              strokeWidth={selected === "router" ? 2.2 : 1.2}
            />
            <circle cx="266" cy="227" r="4" fill="#06B6D4" />
            <text x="277" y="231" fill="#F1F5F9" fontSize="12.5" fontWeight="700">
              AegisRouter
            </text>
            <text x="266" y="248" fill="#94A3B8" fontSize="9.5">
              MultiHopper + MagicBlock
            </text>
            <text
              x="266"
              y="262"
              fill="#67E8F9"
              fontSize="9"
              fontFamily="monospace"
            >
              DAG Track · 125 USDC
            </text>
          </g>

          {/* AegisIntel Node */}
          <g
            onClick={() => setSelected("intel")}
            role="button"
            tabIndex={0}
            aria-label="Inspect AegisIntel Sub-Agent"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setSelected("intel");
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <rect
              x="474"
              y="206"
              width="184"
              height="68"
              rx="12"
              fill={selected === "intel" ? "rgba(139, 92, 246, 0.15)" : "#0E1525"}
              stroke={selected === "intel" ? "#8B5CF6" : "#1E293B"}
              strokeWidth={selected === "intel" ? 2.2 : 1.2}
            />
            <circle cx="492" cy="227" r="4" fill="#8B5CF6" />
            <text x="503" y="231" fill="#F1F5F9" fontSize="12.5" fontWeight="700">
              AegisIntel
            </text>
            <text x="492" y="248" fill="#94A3B8" fontSize="9.5">
              Ace Data Cloud 6-Step MCP
            </text>
            <text
              x="492"
              y="262"
              fill="#C4B5FD"
              fontSize="9"
              fontFamily="monospace"
            >
              Ace Track · $125 Value
            </text>
          </g>

          {/* Bottom Sink Labels */}
          <rect
            x="28"
            y="300"
            width="172"
            height="28"
            rx="7"
            fill="#0A1221"
            stroke="#1E293B"
          />
          <text
            x="114"
            y="318"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="9"
            fontFamily="monospace"
          >
            Kamino Vault · DEX DCA
          </text>

          <rect
            x="248"
            y="300"
            width="184"
            height="28"
            rx="7"
            fill="#0A1221"
            stroke="#1E293B"
          />
          <text
            x="340"
            y="318"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="9"
            fontFamily="monospace"
          >
            4 One-Way Sink Vaults
          </text>

          <rect
            x="474"
            y="300"
            width="184"
            height="28"
            rx="7"
            fill="#0A1221"
            stroke="#1E293B"
          />
          <text
            x="566"
            y="318"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="9"
            fontFamily="monospace"
          >
            SERP · Image · Audio · Video
          </text>
        </svg>

        {/* Quick-select mobile-friendly tabs */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(Object.keys(AGENT_SPECS) as AgentNodeId[]).map((id) => {
            const item = AGENT_SPECS[id];
            const active = selected === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelected(id)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-emerald-500/40 bg-emerald-500/12 text-white"
                    : "border-[#1E293B] bg-[#0E1525] text-[#94A3B8] hover:text-white"
                }`}
              >
                {item.name.replace("AegisFlow ", "")}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Mandate Summary Panel */}
      <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#1E293B] bg-[#090F1B] p-4 sm:p-5 xl:col-span-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0E1525]">
                <AgentIcon id={spec.id} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9]">
                  {spec.name}
                </h3>
                <p className="text-[11px] text-[#94A3B8]">{spec.role}</p>
              </div>
            </div>
            <Badge tone={spec.tone}>{spec.tier}</Badge>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-300">
            {spec.summary}
          </p>

          <div className="mt-4">
            <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
              MCP Interface
            </div>
            <div className="mt-1 truncate rounded-lg border border-[#1E293B] bg-[#0E1525] px-2.5 py-1.5 font-mono text-[11px] text-cyan-200">
              {spec.mcpEndpoint}
            </div>
          </div>

          <div className="mt-4">
            <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
              Delegated Protocol Scope
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {spec.protocols.map((proto) => (
                <span
                  key={proto}
                  className="rounded-md border border-[#1E293B] bg-[#0E1525] px-2 py-0.5 font-mono text-[10px] text-slate-300 uppercase"
                >
                  {proto}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
              <Lock className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              <span>Active Hard Guardrails</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {spec.guardrails(policy).map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-5 border-t border-[#1E293B] pt-3.5">
          <Link
            href={spec.href}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20"
          >
            <span>{spec.ctaLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
