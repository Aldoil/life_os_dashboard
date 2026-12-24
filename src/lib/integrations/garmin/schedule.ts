import { addDays } from "@/features/sport/calculations";
import { toZoned } from "@/lib/dates";
import { ALL_SYNC_SOURCES, type SyncSource } from "./sync";

/**
 * Tiered refresh plan for the scheduled (cron) Garmin sync, evaluated in
 * Europe/Warsaw wall-clock time. The dispatcher calls every 30 minutes; the
 * plan decides what is actually worth fetching, so no per-source state is
 * needed (each slot occurs once per day).
 *
 *  - Fast tier, every 30 min 07:00–22:59: activities, daily summaries
 *    (steps, body battery, stress) and HRV.
 *  - Slow tier, only at fixed slots: sleep (07:00, 09:00, 12:00 — scores
 *    settle after waking) and VO2max (21:00 — changes after workouts).
 *  - Quiet hours 23:00–06:59: nothing runs.
 */
export const FAST_SOURCES: readonly SyncSource[] = [
  "activities",
  "dailySummaries",
  "bodyBattery",
  "hrv",
];
export const QUIET_HOURS = { from: 23, to: 7 } as const;
const SLEEP_HOURS = [7, 9, 12];
const VO2MAX_HOURS = [21];

export type SyncPlan = {
  sources: SyncSource[];
  from: string;
  to: string;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function planScheduledSync(now: Date): SyncPlan | null {
  const zoned = toZoned(now);
  const hour = zoned.getHours();
  if (hour >= QUIET_HOURS.from || hour < QUIET_HOURS.to) return null;

  const today = `${zoned.getFullYear()}-${pad(zoned.getMonth() + 1)}-${pad(zoned.getDate())}`;
  const firstHalfHour = zoned.getMinutes() < 30;
  const sources: SyncSource[] = [...FAST_SOURCES];
  if (firstHalfHour && SLEEP_HOURS.includes(hour)) sources.push("sleep");
  if (firstHalfHour && VO2MAX_HOURS.includes(hour)) sources.push("vo2max");

  // Yesterday + today: late-arriving watch syncs often finish the previous day.
  return { sources, from: addDays(today, -1), to: today };
}

/** Minimum pause after a failed run before the dispatcher tries upstream again. */
export const FAILURE_BACKOFF_MINUTES = {
  rate_limited: 120,
  budget_exceeded: 60,
  default: 60,
} as const;

/** Hard cap of upstream requests for one scheduled run (token + data calls). */
export const SCHEDULED_MAX_REQUESTS = 20;

/** Longest manual backfill (Body Battery accepts a 29-day span; chunks are 28 days). */
export const MAX_BACKFILL_DAYS = 28;

/**
 * Optional manual backfill request body: `{ backfillDays, sources? }`. Returns a plan that
 * re-reads the last N days for the chosen sources (default: sleep + bodyBattery), or null when
 * the body is not a valid backfill (the caller then uses the normal scheduled plan).
 */
export function parseBackfill(raw: unknown, today: string): SyncPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const { backfillDays, sources } = raw as { backfillDays?: unknown; sources?: unknown };
  if (typeof backfillDays !== "number" || !Number.isInteger(backfillDays)) return null;
  if (backfillDays < 1 || backfillDays > MAX_BACKFILL_DAYS) return null;
  let chosen: SyncSource[] = ["sleep", "bodyBattery"];
  if (sources !== undefined) {
    if (
      !Array.isArray(sources) ||
      sources.length === 0 ||
      !sources.every((s): s is SyncSource => ALL_SYNC_SOURCES.includes(s as SyncSource))
    )
      return null;
    chosen = [...new Set(sources)];
  }
  return { sources: chosen, from: addDays(today, -backfillDays), to: today };
}

export function backoffMinutes(errorCode: string | null | undefined): number {
  if (errorCode === "rate_limited") return FAILURE_BACKOFF_MINUTES.rate_limited;
  if (errorCode === "budget_exceeded") return FAILURE_BACKOFF_MINUTES.budget_exceeded;
  return FAILURE_BACKOFF_MINUTES.default;
}

/**
 * Whether the dispatcher should skip upstream calls because the previous
 * attempt failed recently. A `reauth` state never retries automatically.
 */
export function shouldBackOff(
  connection: {
    status: string | null;
    last_attempt_at: string | null;
    last_error_code: string | null;
  } | null,
  now: Date,
): { skip: boolean; reason?: "reauth" | "backoff" } {
  if (!connection) return { skip: false };
  if (connection.status === "reauth") return { skip: true, reason: "reauth" };
  if (connection.status === "error" && connection.last_attempt_at) {
    const elapsedMin = (now.getTime() - Date.parse(connection.last_attempt_at)) / 60_000;
    if (elapsedMin < backoffMinutes(connection.last_error_code)) {
      return { skip: true, reason: "backoff" };
    }
  }
  return { skip: false };
}
