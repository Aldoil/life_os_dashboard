import { z } from "zod";
import { daysBetween } from "./calculations";
import { RACE_LEG_SPORTS, SPORT_TYPES } from "./types";
import { isValidIsoDate } from "@/lib/dates";

export const MAX_SYNC_WINDOW_DAYS = 92;
export const EARLIEST_SYNC_DATE = "2015-01-01";

const isoDate = z.string().refine(isValidIsoDate, "invalid date");

/** One bounded import window; the client loops windows for history. */
export function syncWindowSchema(today: string) {
  return z
    .object({ from: isoDate, to: isoDate })
    .refine((v) => daysBetween(v.from, v.to) >= 0, "from after to")
    .refine((v) => daysBetween(v.from, v.to) < MAX_SYNC_WINDOW_DAYS, "window too large")
    .refine((v) => v.from >= EARLIEST_SYNC_DATE, "too early")
    .refine((v) => v.to <= today, "future date");
}

export const raceLegInputSchema = z.object({
  sport: z.enum(RACE_LEG_SPORTS),
  distanceKm: z.number().positive().max(1000).nullish(),
  targetTimeSec: z.number().int().positive().max(7 * 86_400).nullish(),
});

export const raceInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  sport: z.enum(SPORT_TYPES).default("running"),
  raceDate: isoDate,
  location: z.string().trim().max(120).nullish().transform((v) => v || null),
  distanceKm: z.number().positive().max(1000).nullish(),
  targetTimeSec: z.number().int().positive().max(7 * 86_400).nullish(),
  legs: z.array(raceLegInputSchema).max(7).nullish(),
});

export type RaceInput = z.infer<typeof raceInputSchema>;

/**
 * Parses "h:mm" or "h:mm:ss" into seconds (hours first: "2:55" = 2 h 55 min);
 * null for empty/invalid.
 */
export function parseTargetTime(value: string): number | null {
  const parts = value.trim().split(":").map(Number);
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !Number.isInteger(p) || p < 0)) {
    return null;
  }
  const [h, m, s] = [parts[0]!, parts[1]!, parts[2] ?? 0];
  if (m > 59 || s > 59) return null;
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : null;
}
