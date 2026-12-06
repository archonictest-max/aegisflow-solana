import type { Metadata } from "next";
import { DagRouterCanvas } from "@/components/router/DagRouterCanvas";

export const metadata: Metadata = {
  title: "MultiHopper Non-Circular DAG Studio",
  description:
    "Interactive MultiHopper directed acyclic graph visualizer, DFS cycle detector, unique-principal calculator, and route JSON exporter.",
};

export default function RouterPage() {
  return <DagRouterCanvas />;
}
