"use client";

import { useState } from "react";
import { AlertCircle, Check, ImageDown, Loader2 } from "lucide-react";
import { downloadSvgAsPng } from "@/components/shared/download";

interface DownloadDiagramPngButtonProps {
  svgPath?: string;
  filename?: string;
  label?: string;
  variant?: "cyan" | "violet" | "emerald";
  size?: "xs" | "sm";
  className?: string;
}

const VARIANT_CLASSES: Record<
  NonNullable<DownloadDiagramPngButtonProps["variant"]>,
  string
> = {
  cyan: "border-cyan-500/40 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22",
  violet:
    "border-violet-500/40 bg-violet-500/15 text-violet-100 hover:bg-violet-500/25",
  emerald:
    "border-emerald-500/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22",
};

export function DownloadDiagramPngButton({
  svgPath = "/diagrams/aegisflow-architecture.svg",
  filename = "aegisflow-architecture-1600x900.png",
  label = "Download PNG (1600×900)",
  variant = "cyan",
  size = "xs",
  className = "",
}: DownloadDiagramPngButtonProps) {
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">(
    "idle"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleExport() {
    if (status === "busy") return;
    setStatus("busy");
    setErrorMsg(null);

    const res = await downloadSvgAsPng(svgPath, filename, {
      width: 1600,
      height: 900,
      backgroundColor: "#070B12",
    });

    if (res.ok) {
      setStatus("done");
      window.setTimeout(() => setStatus("idle"), 2400);
    } else {
      setStatus("error");
      setErrorMsg(res.error ?? "PNG export failed.");
    }
  }

  const sizeClass =
    size === "xs"
      ? "px-2.5 py-1.5 text-[11px] gap-1.5"
      : "px-3.5 py-2 text-xs gap-2";

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleExport}
        disabled={status === "busy"}
        title="Rasterizes /diagrams/aegisflow-architecture.svg onto a 1600×900 dark canvas for X / Twitter upload"
        className={`inline-flex cursor-pointer items-center justify-center rounded-lg border font-medium transition-colors whitespace-nowrap disabled:cursor-wait disabled:opacity-70 ${sizeClass} ${
          status === "done"
            ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200"
            : status === "error"
            ? "border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
            : VARIANT_CLASSES[variant]
        } ${className}`}
      >
        {status === "busy" ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : status === "done" ? (
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : status === "error" ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <ImageDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>
          {status === "busy"
            ? "Rendering PNG…"
            : status === "done"
            ? "Downloaded PNG"
            : status === "error"
            ? "Retry PNG Export"
            : label}
        </span>
      </button>

      {status === "error" && errorMsg ? (
        <span
          role="alert"
          className="max-w-[260px] text-right text-[10px] leading-snug text-rose-300"
        >
          {errorMsg}{" "}
          <a
            href={svgPath}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-rose-100"
          >
            Open SVG
          </a>
        </span>
      ) : null}
    </div>
  );
}
