import type { Metadata } from "next";
import { PlaybookHub } from "@/components/playbook/PlaybookHub";

export const metadata: Metadata = {
  title: "Deploy Kit, 18-Day Playbook & X Threads",
  description:
    "Interactive 18-day Steve Arena checklist, copy-paste multi-agent configurations, and 280-char validated X showcase threads.",
};

export default function PlaybookPage() {
  return <PlaybookHub />;
}
