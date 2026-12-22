import "server-only";

import { toZoned } from "@/lib/dates";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { buildDemoSportDataset } from "./demo-data";
import { readLiveSportData, type SyncStatus } from "./read-live-data";
import type { SportDataset } from "./types";

export type SportDataResult =
  | { state: "demo"; today: string; data: SportDataset }
  | { state: "live"; today: string; data: SportDataset; sync: SyncStatus }
  /** No Garmin key configured (or local preview): nothing real to show. */
  | { state: "not_connected"; today: string }
  | { state: "error"; today: string };

export function localToday(now = new Date()): string {
  const zoned = toZoned(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${zoned.getFullYear()}-${pad(zoned.getMonth() + 1)}-${pad(zoned.getDate())}`;
}

/**
 * Data-source seam for the Sport module. Demo data is opt-in per request,
 * labeled in the UI and never persisted. Live data is read through
 * RLS-protected queries after an authenticated owner session.
 */
export async function getSportData(options: {
  demo: boolean;
}): Promise<SportDataResult> {
  const today = localToday();
  if (options.demo) {
    return { state: "demo", today, data: buildDemoSportDataset(today) };
  }
  // Local preview has no owner session, so RLS-protected data is unavailable.
  if (isLocalPreviewMode() || !process.env.GARMIN_PERSONAL_API_KEY) {
    return { state: "not_connected", today };
  }
  const live = await readLiveSportData(today);
  if (!live.ok) return { state: "error", today };
  return { state: "live", today, data: live.data, sync: live.sync };
}
