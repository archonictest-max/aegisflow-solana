import type { Metadata } from "next";
import { AceBriefingStudio } from "@/components/intel/AceBriefingStudio";

export const metadata: Metadata = {
  title: "Ace Data Cloud Intel Studio",
  description:
    "6-step paid Ace Data Cloud MCP briefing workflow, trial-vs-paid qualification tracker, dry-run preview, and receipt logger.",
};

export default function IntelPage() {
  return <AceBriefingStudio />;
}
