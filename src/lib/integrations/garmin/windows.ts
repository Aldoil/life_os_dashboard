import { addDays, daysBetween } from "@/features/sport/calculations";

/** Per-request range limits verified in the owner capability test (HTTP 400 above). */
export const GARMIN_MAX_DAYS = {
  sleep: 28,
  dailySummaries: 90,
  hrv: 90,
  vo2max: 90,
  activities: 90,
  /** Owner test: 29-day span OK (30 days), 60-day span HTTP 400; 28 is the safe chunk. */
  bodyBattery: 28,
} as const;

/** Inclusive [from, to] split into consecutive inclusive chunks of ≤ maxDays. */
export function splitRange(
  from: string,
  to: string,
  maxDays: number,
): Array<{ from: string; to: string }> {
  if (maxDays < 1 || daysBetween(from, to) < 0) return [];
  const chunks: Array<{ from: string; to: string }> = [];
  let cursor = from;
  while (daysBetween(cursor, to) >= 0) {
    const end = addDays(cursor, maxDays - 1);
    const chunkEnd = daysBetween(end, to) < 0 ? to : end;
    chunks.push({ from: cursor, to: chunkEnd });
    cursor = addDays(chunkEnd, 1);
  }
  return chunks;
}
