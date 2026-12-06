import { NextResponse } from "next/server";
import { EvidenceBundleInputSchema } from "@/lib/types";
import { exportSubmissionEvidence } from "@/lib/evidence/exporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      { status: 400 }
    );
  }

  const parsed = EvidenceBundleInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: "Evidence bundle input failed schema validation.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const exported = exportSubmissionEvidence(parsed.data);
    return NextResponse.json(exported, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to generate evidence bundle.";
    return NextResponse.json(
      {
        error: "EXPORT_FAILED",
        message,
      },
      { status: 500 }
    );
  }
}
