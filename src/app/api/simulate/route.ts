import { NextResponse } from "next/server";
import { SimulationInputSchema } from "@/lib/types";
import { runTreasurySimulation } from "@/lib/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    const text = await request.text();
    rawBody = text.trim().length === 0 ? {} : JSON.parse(text);
  } catch {
    return NextResponse.json(
      {
        error: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      { status: 400 }
    );
  }

  const parsed = SimulationInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: "Simulation parameters failed validation.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const result = runTreasurySimulation(parsed.data);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run treasury simulation.";
    return NextResponse.json(
      {
        error: "SIMULATION_FAILED",
        message,
      },
      { status: 500 }
    );
  }
}
