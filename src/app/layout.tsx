import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AegisFlow — Autonomous Solana Micro-Treasury & Routing Sentinel",
    template: "%s · AegisFlow",
  },
  description:
    "Multi-agent Solana micro-treasury sentinel, deterministic mandate guardrail engine, non-circular MultiHopper DAG router, Ace Data Cloud paid intel pipeline, and live read-only mainnet evidence verifier for OOBE Protocol's Steve Capital Agent Challenge.",
  keywords: [
    "Solana",
    "Steve Capital",
    "OOBE Protocol",
    "MultiHopper",
    "Ace Data Cloud",
    "Autonomous Agent",
    "DeFi Treasury",
    "Kamino",
    "Superteam Earn",
  ],
};

export const viewport: Viewport = {
  themeColor: "#070b12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="terminal-grid-bg min-h-screen text-[#F1F5F9] antialiased selection:bg-emerald-500/30 selection:text-emerald-100">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
