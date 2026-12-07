export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface SvgToPngOptions {
  width?: number;
  height?: number;
  backgroundColor?: string;
}

export interface SvgToPngResult {
  ok: boolean;
  error?: string;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Fetches a local/same-origin SVG asset, rasterizes it onto an offscreen canvas
 * (default 1600×900 with #070B12 dark background), and triggers a PNG download.
 * Useful for platforms like X / Twitter that reject raw .svg uploads.
 */
export async function downloadSvgAsPng(
  svgPath: string,
  filename = "aegisflow-architecture-1600x900.png",
  options: SvgToPngOptions = {}
): Promise<SvgToPngResult> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { ok: false, error: "PNG export is only available in the browser." };
  }

  const width = options.width ?? 1600;
  const height = options.height ?? 900;
  const backgroundColor = options.backgroundColor ?? "#070B12";

  // Allow relative same-origin paths only (reject protocol-relative //) to keep canvas untainted.
  if (!svgPath.startsWith("/") || svgPath.startsWith("//")) {
    return {
      ok: false,
      error: "SVG source must be a same-origin root-relative path.",
    };
  }

  let svgObjectUrl: string | null = null;
  try {
    const response = await fetch(svgPath, { cache: "no-cache" });
    if (!response.ok) {
      return {
        ok: false,
        error: `Could not load SVG asset (HTTP ${response.status}).`,
      };
    }

    const svgText = await response.text();
    if (!svgText.includes("<svg")) {
      return {
        ok: false,
        error: "Loaded asset does not contain valid SVG markup.",
      };
    }

    const svgBlob = new Blob([svgText], {
      type: "image/svg+xml;charset=utf-8",
    });
    svgObjectUrl = URL.createObjectURL(svgBlob);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Browser failed to decode SVG into an image."));
      image.src = svgObjectUrl as string;
    });

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        ok: false,
        error: "HTML5 2D canvas context is unavailable in this browser.",
      };
    }

    // Fill crisp dark obsidian backdrop so transparent regions never turn white
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);

    // Aspect-fit centered draw (for 1600×900 SVGs this fills edge-to-edge 1:1)
    const srcW = img.naturalWidth || width;
    const srcH = img.naturalHeight || height;
    const scale = Math.min(width / srcW, height / srcH);
    const drawW = Math.round(srcW * scale);
    const drawH = Math.round(srcH * scale);
    const offsetX = Math.round((width - drawW) / 2);
    const offsetY = Math.round((height - drawH) / 2);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    const pngBlob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob), "image/png");
      } catch {
        resolve(null);
      }
    });

    if (!pngBlob) {
      return {
        ok: false,
        error: "Canvas failed to encode PNG binary. Try opening the SVG directly.",
      };
    }

    triggerBlobDownload(pngBlob, filename);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unexpected error while exporting PNG.",
    };
  } finally {
    if (svgObjectUrl) {
      URL.revokeObjectURL(svgObjectUrl);
    }
  }
}
