import type { Metadata } from "next";
import { EvidenceVerifier } from "@/components/verify/EvidenceVerifier";

export const metadata: Metadata = {
  title: "Live Mainnet Evidence Verifier",
  description:
    "Read-only Solana mainnet balance & transaction verifier, X handle scanner, and SUBMISSION.md evidence bundler.",
};

export default function VerifyPage() {
  return <EvidenceVerifier />;
}
