import { CommandCenterClient } from "@/components/overview/CommandCenterClient";
import {
  DEFAULT_DAG_EDGES,
  DEFAULT_DAG_NODES,
  DEFAULT_MANDATE_POLICY,
  DEMO_ACE_RECEIPTS,
  DEMO_EVIDENCE_BUNDLE,
  DEMO_SWAP_HISTORY,
} from "@/lib/presets";
import {
  auditCompliance,
  runTreasurySimulation,
  validateDagRoutes,
} from "@/lib/engine";
import { evaluateAceQualification } from "@/lib/ace/pipeline";
import { evaluateTrackReadiness } from "@/lib/evidence/exporter";

export default function HomePage() {
  const demoTracks = evaluateTrackReadiness(DEMO_EVIDENCE_BUNDLE);
  const demoDagResult = validateDagRoutes(
    DEFAULT_DAG_NODES,
    DEFAULT_DAG_EDGES,
    [],
    DEFAULT_MANDATE_POLICY.minRouteTransferMicroUsdc
  );
  const demoCompliance = auditCompliance({
    swaps: DEMO_SWAP_HISTORY,
    routes: DEFAULT_DAG_EDGES,
    aceReceipts: DEMO_ACE_RECEIPTS,
    reverseSwapCooldownMinutes: DEFAULT_MANDATE_POLICY.reverseSwapCooldownMinutes,
  });
  const aceQual = evaluateAceQualification(DEMO_ACE_RECEIPTS);
  const sim = runTreasurySimulation({
    totalCapitalMicroUsdc: DEFAULT_MANDATE_POLICY.totalCapitalMicroUsdc,
    regime: DEFAULT_MANDATE_POLICY.regime,
    scenario: "sideways",
  });

  const overallDemoScore =
    demoTracks.length > 0
      ? Math.round(
          demoTracks.reduce((sum, item) => sum + item.score, 0) /
            demoTracks.length
        )
      : 0;

  return (
    <CommandCenterClient
      demoTracks={demoTracks}
      demoDagResult={demoDagResult}
      demoCompliance={demoCompliance}
      overallDemoScore={overallDemoScore}
      simFinalValueMicroUsdc={sim.summary.finalPortfolioValueMicroUsdc}
      simYieldMicroUsdc={sim.summary.totalKaminoYieldMicroUsdc}
      simRoutes={sim.summary.totalCompletedRoutes}
      aceQualifyingCount={aceQual.qualifyingPaidCount}
    />
  );
}
