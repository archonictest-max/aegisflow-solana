import type { AceRequestReceipt } from "@/lib/types";

export const STORAGE_KEYS = {
  aceReceipts: "aegisflow:ace-receipts:v1",
  playbookCompleted: "aegisflow:playbook-completed:v1",
  dataMode: "aegisflow:data-mode:v1",
  submissionUrls: "aegisflow:submission-urls:v1",
} as const;

export interface StoredSubmissionUrls {
  liveAppUrl: string;
  repoUrl: string;
  steveArenaUrl: string;
}

export function readStoredSubmissionUrls(): StoredSubmissionUrls | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.submissionUrls);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    return {
      liveAppUrl: typeof obj.liveAppUrl === "string" ? obj.liveAppUrl : "",
      repoUrl: typeof obj.repoUrl === "string" ? obj.repoUrl : "",
      steveArenaUrl:
        typeof obj.steveArenaUrl === "string" ? obj.steveArenaUrl : "",
    };
  } catch {
    return null;
  }
}

export function writeStoredSubmissionUrls(urls: StoredSubmissionUrls): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.submissionUrls,
      JSON.stringify(urls)
    );
  } catch {
    // Ignore quota / private browsing errors gracefully
  }
}

export function readStoredAceReceipts(): AceRequestReceipt[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.aceReceipts);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed as AceRequestReceipt[];
  } catch {
    return null;
  }
}

export function writeStoredAceReceipts(receipts: AceRequestReceipt[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.aceReceipts,
      JSON.stringify(receipts)
    );
  } catch {
    // Ignore quota / private browsing errors gracefully
  }
}

export function readStoredPlaybookDays(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.playbookCompleted);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is number => typeof item === "number");
  } catch {
    return [];
  }
}

export function writeStoredPlaybookDays(days: number[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.playbookCompleted,
      JSON.stringify(days)
    );
  } catch {
    // Ignore storage errors gracefully
  }
}
