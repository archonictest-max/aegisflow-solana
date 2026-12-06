"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpenCheck,
  Clock,
  ExternalLink,
  GitBranch,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Verified,
  X,
} from "lucide-react";
import { BOUNTY_DEADLINE_ISO } from "@/lib/types";
import { formatCountdown } from "@/lib/format";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof LayoutDashboard;
  accent: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Command Center",
    shortLabel: "Overview",
    description: "3-track readiness & 4-agent topology",
    icon: LayoutDashboard,
    accent: "text-emerald-400",
  },
  {
    href: "/mandates",
    label: "Mandate Lab",
    shortLabel: "Mandates",
    description: "Guardrails, kill switch & action gate",
    icon: ShieldCheck,
    accent: "text-emerald-400",
  },
  {
    href: "/router",
    label: "MultiHopper DAG",
    shortLabel: "DAG Router",
    description: "Non-circular split & cycle detector",
    icon: GitBranch,
    accent: "text-cyan-400",
  },
  {
    href: "/intel",
    label: "Ace Intel Studio",
    shortLabel: "Ace Intel",
    description: "6-step paid MCP briefing pipeline",
    icon: Sparkles,
    accent: "text-violet-400",
  },
  {
    href: "/simulator",
    label: "18-Day Simulator",
    shortLabel: "Simulator",
    description: "Yield, DCA & fee drag projection",
    icon: TrendingUp,
    accent: "text-cyan-400",
  },
  {
    href: "/verify",
    label: "Evidence Verifier",
    shortLabel: "Verify",
    description: "Read-only mainnet RPC & export",
    icon: Verified,
    accent: "text-emerald-400",
  },
  {
    href: "/playbook",
    label: "Deploy & Playbook",
    shortLabel: "Playbook",
    description: "Steve Capital kit, 18d plan & X threads",
    icon: BookOpenCheck,
    accent: "text-amber-400",
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [countdownLabel, setCountdownLabel] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  // Hydration-safe deadline timer: only computes Date.now() after mount.
  useEffect(() => {
    const update = () => {
      const state = formatCountdown(BOUNTY_DEADLINE_ISO, Date.now());
      setCountdownLabel(state.label);
      setExpired(state.expired);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Close mobile drawer on route change or Escape key
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? NAV_ITEMS[0];

  const renderNavLinks = () => (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 px-3">
      <div className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.14em] text-[#64748B] uppercase">
        Sentinel Modules
      </div>
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all ${
              isActive
                ? "border-emerald-500/35 bg-emerald-500/10 text-[#F1F5F9] shadow-[0_0_20px_-10px_rgba(16,185,129,0.5)]"
                : "border-transparent text-[#94A3B8] hover:border-[#1E293B] hover:bg-[#0E1525]/90 hover:text-[#F1F5F9]"
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 transition-colors ${
                isActive ? item.accent : "text-slate-500 group-hover:text-slate-300"
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium leading-tight">
                {item.label}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#64748B]">
                {item.description}
              </div>
            </div>
          </Link>
        );
      })}
    </nav>
  );

  const renderBrand = () => (
    <Link href="/" className="flex items-center gap-3 px-4 py-4">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/20 via-cyan-500/15 to-[#0E1525] shadow-inner">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 text-emerald-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          aria-hidden="true"
        >
          <path
            d="M12 2.5L4.5 6v5.5c0 4.7 3.2 8.9 7.5 10 4.3-1.1 7.5-5.3 7.5-10V6L12 2.5z"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 12.2l2.3 2.3 4.8-5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-cyan-300"
            stroke="currentColor"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-bold tracking-tight text-[#F1F5F9]">
            AegisFlow
          </span>
          <span className="rounded border border-emerald-500/30 bg-emerald-500/12 px-1 py-0.2 font-mono text-[9px] font-semibold text-emerald-300">
            v1.0
          </span>
        </div>
        <p className="truncate text-[10px] text-[#64748B]">
          Solana Treasury Sentinel
        </p>
      </div>
    </Link>
  );

  const renderSidebarFooter = () => (
    <div className="mt-auto space-y-2.5 border-t border-[#1E293B] p-3.5">
      <div className="rounded-xl border border-[#1E293B] bg-[#090F1B] p-3">
        <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#94A3B8] uppercase">
          <span>Target Bounty Pool</span>
          <span className="font-mono text-emerald-400">$500</span>
        </div>
        <div className="mt-2 space-y-1 text-[11px] text-[#94A3B8]">
          <div className="flex items-center justify-between">
            <span>Steve Capital Main</span>
            <span className="font-mono text-slate-200">250 USDC</span>
          </div>
          <div className="flex items-center justify-between">
            <span>MultiHopper MCP</span>
            <span className="font-mono text-cyan-300">125 USDC</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Ace Data Cloud</span>
            <span className="font-mono text-violet-300">$125</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#64748B]">
        <a
          href="https://steve.oobeprotocol.ai/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 transition-colors hover:text-emerald-300"
        >
          <span>Steve Capital</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
        <span aria-hidden="true">·</span>
        <a
          href="https://platform.acedata.cloud/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 transition-colors hover:text-violet-300"
        >
          <span>Ace Cloud</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full max-w-[100vw] overflow-x-hidden">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#1E293B] lg:bg-[#080D17]/95 lg:backdrop-blur-md">
        {renderBrand()}
        <div className="mt-1 flex-1 overflow-y-auto pb-4">{renderNavLinks()}</div>
        {renderSidebarFooter()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-[#1E293B] bg-[#080D17] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E293B] pr-3">
              {renderBrand()}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#1E293B] bg-[#0E1525] text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex-1 overflow-y-auto pb-4">
              {renderNavLinks()}
            </div>
            {renderSidebarFooter()}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Telemetry Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#1E293B] bg-[#070B12]/90 px-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#1E293B] bg-[#0E1525] text-slate-200 hover:border-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-[#F1F5F9]">
                  {activeNav.label}
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline-flex">
                  <Activity className="h-2.5 w-2.5" aria-hidden="true" />
                  Read-Only Safe
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0E1525] px-2.5 py-1 text-[11px] text-[#94A3B8] md:flex">
              <span
                className="h-1.5 w-1.5 rounded-full bg-cyan-400"
                aria-hidden="true"
              />
              <span>mainnet-beta</span>
            </div>

            <div
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${
                expired
                  ? "border-rose-500/40 bg-rose-500/12 text-rose-200"
                  : "border-[#1E293B] bg-[#0E1525] text-slate-200"
              }`}
              title="Deadline: December 24, 2026 at 22:59 UTC"
            >
              <Clock
                className="h-3.5 w-3.5 shrink-0 text-amber-400"
                aria-hidden="true"
              />
              <span className="hidden text-[#94A3B8] sm:inline">Deadline:</span>
              <span
                className="font-mono font-medium tabular-nums"
                suppressHydrationWarning
              >
                {countdownLabel ?? "Dec 24 · 22:59 UTC"}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] min-w-0 flex-1 px-3 py-5 sm:px-6 sm:py-6">
          {children}
        </main>

        <footer className="border-t border-[#1E293B]/80 px-3 py-4 text-center text-[11px] text-[#64748B] sm:px-6">
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2">
            <span>
              AegisFlow · Autonomous Solana Micro-Treasury &amp; Routing Sentinel
              for OOBE Protocol&apos;s Steve Capital Agent Challenge
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Non-custodial · Strict DAG · Zero private keys
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
