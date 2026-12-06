import type { Metadata } from "next";
import { TreasurySimulator } from "@/components/simulator/TreasurySimulator";

export const metadata: Metadata = {
  title: "18-Day Treasury & Fee Simulator",
  description:
    "Deterministic 18-day Solana micro-treasury simulation across 4 market scenarios and 3 allocation regimes.",
};

export default function SimulatorPage() {
  return <TreasurySimulator />;
}
