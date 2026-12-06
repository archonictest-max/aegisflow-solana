import type { Metadata } from "next";
import { MandateWorkbench } from "@/components/mandates/MandateWorkbench";

export const metadata: Metadata = {
  title: "Policy & Mandate Guardrail Lab",
  description:
    "Interactive Steve Capital spending mandate configurator, emergency kill switch, action gate validator, and JSON exporter.",
};

export default function MandatesPage() {
  return <MandateWorkbench />;
}
