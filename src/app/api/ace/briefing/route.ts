import { NextResponse } from "next/server";
import { AceBriefingRunRequestSchema } from "@/lib/types";
import { runAceBriefingStep } from "@/lib/ace/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redactSecret(message: string, secret?: string): string {
  let sanitized = message.replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]");
  if (secret && secret.length > 0) {
    sanitized = sanitized.split(secret).join("[redacted]");
  }
  return sanitized;
}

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

  const parsed = AceBriefingRunRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        message: "Ace Data Cloud briefing request failed validation.",
        issues: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  // Strictly read server-side token — never accept or echo token values.
  const apiToken = process.env.ACEDATACLOUD_API_TOKEN?.trim() || undefined;
  const liveTokenConfigured = Boolean(apiToken);

  if (parsed.data.mode === "live") {
    if (!parsed.data.confirmPaidSpend) {
      return NextResponse.json(
        {
          error: "PAID_SPEND_CONFIRMATION_REQUIRED",
          message:
            "Live Ace Data Cloud calls consume purchased credits. Pass confirmPaidSpend: true to explicitly authorize live execution, or use mode: 'dry_run'.",
          liveTokenConfigured,
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!apiToken) {
      return NextResponse.json(
        {
          error: "ACE_TOKEN_NOT_CONFIGURED",
          message:
            "Server-side ACEDATACLOUD_API_TOKEN is not configured. Add it to your local gitignored .env.local to trigger live MCP briefings, or use dry_run preview mode.",
          liveTokenConfigured: false,
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  try {
    const response = await runAceBriefingStep(parsed.data, {
      apiToken: parsed.data.mode === "live" ? apiToken : undefined,
    });

    return NextResponse.json(
      {
        ...response,
        liveTokenConfigured,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    const rawMessage =
      err instanceof Error
        ? err.message
        : "Ace Data Cloud briefing execution failed.";
    return NextResponse.json(
      {
        error: "ACE_UPSTREAM_ERROR",
        message: redactSecret(rawMessage, apiToken),
        liveTokenConfigured,
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
