import { z } from "zod";
import type { SportType } from "@/features/sport/types";

/**
 * Pure mapping from Garmin Personal API payloads to our canonical rows.
 * Lenient schemas (everything optional): absent/invalid fields become null,
 * never 0. Field names come from the owner capability test (G0_DISCOVERY §1a).
 */

const num = z.number().finite().nullish();
const str = z.string().nullish();

export const garminActivitySchema = z.object({
  activityId: z.union([z.number(), z.string()]),
  activityName: str,
  startTimeLocal: str,
  startTimeGMT: str,
  activityType: z.object({ typeKey: str }).nullish(),
  distance: num,
  duration: num,
  elapsedDuration: num,
  movingDuration: num,
  averageHR: num,
  maxHR: num,
  elevationGain: num,
  avgPower: num,
  normPower: num,
  aerobicTrainingEffect: num,
  anaerobicTrainingEffect: num,
  activityTrainingLoad: num,
  hrTimeInZone_1: num,
  hrTimeInZone_2: num,
  hrTimeInZone_3: num,
  hrTimeInZone_4: num,
  hrTimeInZone_5: num,
});

export const garminActivityListSchema = z.array(z.unknown());

const SPORT_BY_TYPE_KEY: Record<string, SportType> = {
  running: "running",
  treadmill_running: "running",
  track_running: "running",
  virtual_run: "running",
  trail_running: "trail_running",
  cycling: "cycling",
  road_biking: "cycling",
  mountain_biking: "cycling",
  gravel_cycling: "cycling",
  e_bike_fitness: "cycling",
  indoor_cycling: "indoor_cycling",
  virtual_ride: "indoor_cycling",
  lap_swimming: "swimming",
  open_water_swimming: "swimming",
  strength_training: "strength",
  walking: "walking",
  hiking: "hiking",
  multi_sport: "multisport",
};

export function canonicalSport(typeKey: string | null | undefined): SportType {
  return (typeKey && SPORT_BY_TYPE_KEY[typeKey]) || "other";
}

/** Garmin local timestamps look like "2026-12-20 07:31:02". */
export function localDateOf(startTimeLocal: string | null | undefined) {
  const match = /^(\d{4}-\d{2}-\d{2})[ T]/.exec(startTimeLocal ?? "");
  return match ? match[1]! : null;
}

function toIsoUtc(gmt: string | null | undefined): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(gmt ?? "");
  return match ? `${match[1]}T${match[2]}Z` : null;
}

/** Zero or negative means "not measured" for these metrics → null. */
function positive(value: number | null | undefined): number | null {
  return value != null && value > 0 ? value : null;
}

function seconds(value: number | null | undefined): number | null {
  return value != null && value >= 0 ? Math.round(value) : null;
}

export type ActivityRow = {
  external_id: string;
  sport_type: SportType;
  source_type: string | null;
  title: string;
  start_at: string;
  local_date: string;
  elapsed_sec: number | null;
  moving_sec: number | null;
  distance_m: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  elevation_gain_m: number | null;
  avg_power_w: number | null;
  norm_power_w: number | null;
  training_effect_aerobic: number | null;
  training_effect_anaerobic: number | null;
  training_load: number | null;
  zone_sec: number[] | null;
};

export function mapActivity(raw: unknown): ActivityRow | null {
  const parsed = garminActivitySchema.safeParse(raw);
  if (!parsed.success) return null;
  const a = parsed.data;
  const localDate = localDateOf(a.startTimeLocal);
  const startAt = toIsoUtc(a.startTimeGMT);
  if (!localDate || !startAt) return null;

  const zones = [
    a.hrTimeInZone_1,
    a.hrTimeInZone_2,
    a.hrTimeInZone_3,
    a.hrTimeInZone_4,
    a.hrTimeInZone_5,
  ];
  const zonesKnown =
    zones.every((z) => z != null && z >= 0) &&
    zones.reduce<number>((sum, z) => sum + (z ?? 0), 0) > 0;

  const typeKey = a.activityType?.typeKey ?? null;
  return {
    external_id: String(a.activityId),
    sport_type: canonicalSport(typeKey),
    source_type: typeKey,
    title: (a.activityName ?? "").trim() || typeKey || "Activity",
    start_at: startAt,
    local_date: localDate,
    // Elapsed is the default training volume; fall back to duration only
    // when elapsed is absent (documented in docs/modules/sport.md).
    elapsed_sec: seconds(a.elapsedDuration ?? a.duration),
    moving_sec: seconds(a.movingDuration),
    distance_m: positive(a.distance),
    avg_hr: positive(a.averageHR) != null ? Math.round(a.averageHR!) : null,
    max_hr: positive(a.maxHR) != null ? Math.round(a.maxHR!) : null,
    elevation_gain_m: a.elevationGain != null && a.elevationGain >= 0 ? a.elevationGain : null,
    avg_power_w: positive(a.avgPower),
    norm_power_w: positive(a.normPower),
    training_effect_aerobic: positive(a.aerobicTrainingEffect),
    training_effect_anaerobic: positive(a.anaerobicTrainingEffect),
    training_load: positive(a.activityTrainingLoad),
    zone_sec: zonesKnown ? zones.map((z) => Math.round(z ?? 0)) : null,
  };
}

// --- Sleep --------------------------------------------------------------

const sleepSchema = z.object({
  calendarDate: str,
  sleepTimeSeconds: num,
  deepSleepSeconds: num,
  lightSleepSeconds: num,
  remSleepSeconds: num,
  awakeSleepSeconds: num,
  // Epoch milliseconds (verified structure in the owner capability test).
  sleepStartTimestampGMT: num,
  sleepEndTimestampGMT: num,
  sleepScores: z.object({ overall: z.object({ value: num }).nullish() }).nullish(),
});

export type SleepRow = {
  local_date: string;
  sleep_sec: number | null;
  sleep_score: number | null;
  deep_sec: number | null;
  rem_sec: number | null;
  light_sec: number | null;
  awake_sec: number | null;
  sleep_start_at: string | null;
  sleep_end_at: string | null;
};

function epochMsToIso(ms: number | null | undefined): string | null {
  return ms != null && ms > 1_000_000_000_000 && ms < 4_000_000_000_000
    ? new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z")
    : null;
}

export function mapSleep(raw: unknown): SleepRow | null {
  const parsed = sleepSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.calendarDate) return null;
  const s = parsed.data;
  // No measured sleep on that date: skip rather than store a fake zero night.
  if (positive(s.sleepTimeSeconds) == null) return null;
  const score = s.sleepScores?.overall?.value;
  return {
    local_date: s.calendarDate!,
    sleep_sec: seconds(s.sleepTimeSeconds),
    sleep_score: score != null && score >= 0 && score <= 100 ? Math.round(score) : null,
    deep_sec: seconds(s.deepSleepSeconds),
    rem_sec: seconds(s.remSleepSeconds),
    light_sec: seconds(s.lightSleepSeconds),
    awake_sec: seconds(s.awakeSleepSeconds),
    sleep_start_at: epochMsToIso(s.sleepStartTimestampGMT),
    sleep_end_at: epochMsToIso(s.sleepEndTimestampGMT),
  };
}

export function extractSleepList(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") {
    const nested = (body as Record<string, unknown>).dailySleepDTOs;
    if (Array.isArray(nested)) return nested;
  }
  return [];
}

// --- HRV ----------------------------------------------------------------

const hrvSchema = z.object({
  calendarDate: str,
  lastNightAvg: num,
  status: str,
  baseline: z
    .object({ balancedLow: num, balancedUpper: num })
    .nullish(),
});

export type HrvRow = {
  local_date: string;
  hrv_ms: number | null;
  hrv_baseline_low: number | null;
  hrv_baseline_high: number | null;
  hrv_status: string | null;
};

export function mapHrv(raw: unknown): HrvRow | null {
  const parsed = hrvSchema.safeParse(raw);
  if (!parsed.success || !parsed.data.calendarDate) return null;
  const h = parsed.data;
  const value = positive(h.lastNightAvg);
  if (value == null) return null;
  return {
    local_date: h.calendarDate!,
    hrv_ms: Math.round(value),
    hrv_baseline_low: positive(h.baseline?.balancedLow) != null ? Math.round(h.baseline!.balancedLow!) : null,
    hrv_baseline_high: positive(h.baseline?.balancedUpper) != null ? Math.round(h.baseline!.balancedUpper!) : null,
    hrv_status: h.status ?? null,
  };
}

export function extractHrvList(body: unknown): unknown[] {
  if (body && typeof body === "object") {
    const list = (body as Record<string, unknown>).hrvSummaries;
    if (Array.isArray(list)) return list;
  }
  return [];
}

// --- Daily summary (resting HR, stress, Body Battery) --------------------

const dailySummarySchema = z.object({
  calendarDate: str,
  wellnessChronology: z.object({ endTimestampGmt: str }).nullish(),
  heartRate: z.object({ restingValue: num }).nullish(),
  stress: z.object({ avgLevel: num }).nullish(),
  bodyBattery: z
    .object({ minValue: num, maxValue: num, latestValue: num })
    .nullish(),
  movement: z
    .object({
      steps: z.object({ value: num, goal: num, distanceInMeters: num }).nullish(),
    })
    .nullish(),
});

export type DailySummaryRow = {
  local_date: string;
  resting_hr: number | null;
  avg_stress: number | null;
  body_battery_latest: number | null;
  body_battery_min: number | null;
  body_battery_max: number | null;
  body_battery_at: string | null;
  steps: number | null;
  step_goal: number | null;
  step_distance_m: number | null;
};

function inRange(value: number | null | undefined, min: number, max: number) {
  return value != null && value >= min && value <= max ? Math.round(value) : null;
}

export function mapDailySummary(raw: unknown): DailySummaryRow | null {
  const parsed = dailySummarySchema.safeParse(raw);
  if (!parsed.success || !parsed.data.calendarDate) return null;
  const d = parsed.data;
  const bb = d.bodyBattery;
  const latest = inRange(bb?.latestValue, 0, 100);
  return {
    local_date: d.calendarDate!,
    resting_hr: inRange(d.heartRate?.restingValue, 20, 200),
    // Garmin reports -1/-2 when stress was not measured; keep those as null.
    avg_stress: inRange(d.stress?.avgLevel, 0, 100),
    body_battery_latest: latest,
    body_battery_min: inRange(bb?.minValue, 0, 100),
    body_battery_max: inRange(bb?.maxValue, 0, 100),
    body_battery_at:
      latest != null ? toIsoUtc(d.wellnessChronology?.endTimestampGmt) : null,
    // 0 steps means the watch was not worn / no data, not a measured zero day.
    steps: positive(d.movement?.steps?.value) != null ? Math.round(d.movement!.steps!.value!) : null,
    step_goal: positive(d.movement?.steps?.goal) != null ? Math.round(d.movement!.steps!.goal!) : null,
    step_distance_m:
      positive(d.movement?.steps?.distanceInMeters) != null
        ? Math.round(d.movement!.steps!.distanceInMeters!)
        : null,
  };
}

export function extractDailySummaries(body: unknown): unknown[] {
  if (body && typeof body === "object") {
    const list = (body as Record<string, unknown>).data;
    if (Array.isArray(list)) return list;
  }
  return [];
}

// --- VO2max -------------------------------------------------------------

const vo2Schema = z.object({
  generic: z
    .object({
      calendarDate: str,
      vo2MaxPreciseValue: num,
      vo2MaxValue: num,
      sport: str,
    })
    .nullish(),
  cycling: z
    .object({
      calendarDate: str,
      vo2MaxPreciseValue: num,
      vo2MaxValue: num,
    })
    .nullish(),
});

export type Vo2Row = {
  sport_type: "running" | "cycling";
  local_date: string;
  value: number;
};

export function mapVo2Max(raw: unknown): Vo2Row[] {
  const parsed = vo2Schema.safeParse(raw);
  if (!parsed.success) return [];
  const rows: Vo2Row[] = [];
  const generic = parsed.data.generic;
  const genericValue = positive(generic?.vo2MaxPreciseValue ?? generic?.vo2MaxValue);
  if (generic?.calendarDate && genericValue != null) {
    // "generic" is Garmin's running VO2max; only accept it when labelled so.
    const sport = (generic.sport ?? "").toLowerCase();
    if (sport === "running" || sport === "") {
      rows.push({
        sport_type: "running",
        local_date: generic.calendarDate,
        value: Math.round(genericValue * 10) / 10,
      });
    }
  }
  const cycling = parsed.data.cycling;
  const cyclingValue = positive(cycling?.vo2MaxPreciseValue ?? cycling?.vo2MaxValue);
  if (cycling?.calendarDate && cyclingValue != null) {
    rows.push({
      sport_type: "cycling",
      local_date: cycling.calendarDate,
      value: Math.round(cyclingValue * 10) / 10,
    });
  }
  return rows;
}

// --- Body Battery day edges (first/last sample of the local day) ----------

const bodyBatteryDaySchema = z.object({
  date: str,
  charged: num,
  drained: num,
  // Documented descriptor order: [timestamp (epoch ms), bodyBatteryLevel].
  bodyBatteryValuesArray: z.array(z.array(z.number().finite().nullable())).nullish(),
});

export type BodyBatterySample = [timestampMs: number, level: number];

export type BodyBatteryDayRow = {
  local_date: string;
  /** Sparse samples of the Garmin day (about 6), sorted by time. */
  body_battery_samples: BodyBatterySample[] | null;
  body_battery_charged: number | null;
  body_battery_drained: number | null;
};

export function extractBodyBatteryList(body: unknown): unknown[] {
  return Array.isArray(body) ? body : [];
}

/**
 * Keeps only valid samples. "After waking" / "before sleep" are derived later
 * from these plus the sleep window, because a night can cross midnight.
 */
export function mapBodyBatteryDay(raw: unknown): BodyBatteryDayRow | null {
  const parsed = bodyBatteryDaySchema.safeParse(raw);
  if (!parsed.success || !parsed.data.date) return null;
  const d = parsed.data;
  const samples: BodyBatterySample[] = [];
  for (const [ts, value] of d.bodyBatteryValuesArray ?? []) {
    const level = inRange(value ?? undefined, 0, 100);
    if (ts != null && Number.isFinite(ts) && ts > 1_000_000_000_000 && level != null) {
      samples.push([Math.round(ts), level]);
    }
  }
  samples.sort((a, b) => a[0] - b[0]);
  return {
    local_date: d.date!,
    body_battery_samples: samples.length > 0 ? samples : null,
    body_battery_charged: seconds(d.charged),
    body_battery_drained: seconds(d.drained),
  };
}
