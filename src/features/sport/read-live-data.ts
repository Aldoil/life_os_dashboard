import "server-only";

import { addDays } from "./calculations";
import { RACE_LEG_SPORTS, SPORT_TYPES, type RaceLeg, type Activity, type HealthDay, type Race, type SportDataset, type SportType, type Vo2Max } from "./types";
import { createClient } from "@/lib/supabase/server";
import { EARLIEST_SYNC_DATE } from "./schemas";

export type SyncStatus = {
  status: string | null;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  lastErrorCode: string | null;
  coverageStart: string | null;
  coverageEnd: string | null;
};

const PAGE = 1000;

function toSport(value: unknown): SportType {
  return SPORT_TYPES.find((s) => s === value) ?? "other";
}

const n = (value: unknown): number | null =>
  value == null || value === "" ? null : Number(value);

export function mapActivityRow(row: Record<string, unknown>): Activity {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    sport: toSport(row.sport_type),
    sourceType: (row.source_type as string | null) ?? null,
    startAt: String(row.start_at),
    localDate: String(row.local_date),
    elapsedSec: n(row.elapsed_sec),
    movingSec: n(row.moving_sec),
    distanceM: n(row.distance_m),
    avgHr: n(row.avg_hr),
    maxHr: n(row.max_hr),
    elevationGainM: n(row.elevation_gain_m),
    avgPowerW: n(row.avg_power_w),
    trainingEffectAerobic: n(row.training_effect_aerobic),
    trainingEffectAnaerobic: n(row.training_effect_anaerobic),
    trainingLoad: n(row.training_load),
    zoneSec: Array.isArray(row.zone_sec) ? (row.zone_sec as number[]) : null,
    source: "garmin",
  };
}

export function mapHealthRow(row: Record<string, unknown>): HealthDay {
  return {
    localDate: String(row.local_date),
    sleepSec: n(row.sleep_sec),
    sleepScore: n(row.sleep_score),
    deepSec: n(row.deep_sec),
    remSec: n(row.rem_sec),
    lightSec: n(row.light_sec),
    hrvMs: n(row.hrv_ms),
    hrvStatus: (row.hrv_status as string | null) ?? null,
    hrvBaselineLow: n(row.hrv_baseline_low),
    hrvBaselineHigh: n(row.hrv_baseline_high),
    restingHr: n(row.resting_hr),
    avgStress: n(row.avg_stress),
    steps: n(row.steps),
    stepGoal: n(row.step_goal),
    stepDistanceM: n(row.step_distance_m),
    bodyBatteryLatest: n(row.body_battery_latest),
    bodyBatteryMin: n(row.body_battery_min),
    bodyBatteryMax: n(row.body_battery_max),
    bodyBatteryAt: (row.body_battery_at as string | null) ?? null,
    sleepStartAt: (row.sleep_start_at as string | null) ?? null,
    sleepEndAt: (row.sleep_end_at as string | null) ?? null,
    bodyBatterySamples: toSamples(row.body_battery_samples),
    bodyBatteryCharged: n(row.body_battery_charged),
    bodyBatteryDrained: n(row.body_battery_drained),
  };
}

function toSamples(value: unknown): Array<[number, number]> | null {
  if (!Array.isArray(value)) return null;
  const samples = value.filter(
    (item): item is [number, number] =>
      Array.isArray(item) &&
      typeof item[0] === "number" &&
      typeof item[1] === "number" &&
      item[1] >= 0 &&
      item[1] <= 100,
  );
  return samples.length ? samples : null;
}

export function mapRaceRow(row: Record<string, unknown>): Race {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    sport: toSport(row.sport_type),
    raceDate: String(row.race_date),
    location: (row.location as string | null) ?? null,
    distanceM: n(row.distance_m),
    targetTimeSec: n(row.target_time_sec),
    legs: Array.isArray(row.legs)
      ? (row.legs as Array<Record<string, unknown>>)
          .filter((leg) => RACE_LEG_SPORTS.includes(leg.sport as never))
          .map((leg) => ({
            sport: leg.sport as RaceLeg["sport"],
            distanceM: n(leg.distance_m),
            targetTimeSec: n(leg.target_time_sec),
          }))
      : null,
  };
}

export type LiveSportResult =
  | { ok: true; data: SportDataset; sync: SyncStatus }
  | { ok: false };

/** Reads the owner's synced sport data through RLS-protected queries. */
export async function readLiveSportData(today: string): Promise<LiveSportResult> {
  const supabase = await createClient();
  // All synced history (the importer never goes before EARLIEST_SYNC_DATE), paged below.
  // Limiting this to "last year" hid older years as soon as a new year began.
  const activitiesFrom = EARLIEST_SYNC_DATE;
  const healthFrom = addDays(today, -120);

  const activityRows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("activities")
      .select("*")
      .gte("local_date", activitiesFrom)
      .order("start_at", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) return { ok: false };
    activityRows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }

  const [health, vo2, races, connection] = await Promise.all([
    supabase
      .from("health_daily")
      .select("*")
      .gte("local_date", healthFrom)
      .order("local_date", { ascending: true })
      .limit(400),
    supabase
      .from("performance_metrics")
      .select("sport_type, local_date, value")
      .eq("metric_type", "vo2max")
      .order("local_date", { ascending: false })
      .limit(50),
    supabase.from("races").select("*").order("race_date", { ascending: true }).limit(200),
    supabase
      .from("integration_connections")
      .select(
        "status, last_success_at, last_attempt_at, last_error_code, coverage_start, coverage_end",
      )
      .eq("provider", "garmin")
      .maybeSingle(),
  ]);
  if (health.error || vo2.error || races.error) return { ok: false };

  const latestVo2 = (sport: "running" | "cycling"): Vo2Max | null => {
    const row = (vo2.data ?? []).find((r) => r.sport_type === sport);
    return row
      ? { value: Number(row.value), observedAt: `${row.local_date}T00:00:00Z` }
      : null;
  };

  const c = connection.data;
  const lastSuccessAt = (c?.last_success_at as string | null) ?? null;
  return {
    ok: true,
    data: {
      activities: activityRows.map(mapActivityRow),
      health: (health.data ?? []).map(mapHealthRow),
      races: (races.data ?? []).map(mapRaceRow),
      vo2max: { running: latestVo2("running"), cycling: latestVo2("cycling") },
      coverageFrom: (c?.coverage_start as string | null) ?? null,
      provenance: {
        source: "Garmin Connect",
        asOf: lastSuccessAt ?? new Date(0).toISOString(),
        mode: "live",
      },
    },
    sync: {
      status: (c?.status as string | null) ?? null,
      lastSuccessAt,
      lastAttemptAt: (c?.last_attempt_at as string | null) ?? null,
      lastErrorCode: (c?.last_error_code as string | null) ?? null,
      coverageStart: (c?.coverage_start as string | null) ?? null,
      coverageEnd: (c?.coverage_end as string | null) ?? null,
    },
  };
}

/** Lightweight read for the home dashboard: recent daily health rows only. */
export async function readRecentHealth(
  today: string,
  days: number,
): Promise<{ ok: true; days: HealthDay[]; lastSuccessAt: string | null } | { ok: false }> {
  const supabase = await createClient();
  const [health, connection] = await Promise.all([
    supabase
      .from("health_daily")
      .select("*")
      .gte("local_date", addDays(today, -(days - 1)))
      .order("local_date", { ascending: true })
      .limit(days + 5),
    supabase
      .from("integration_connections")
      .select("last_success_at")
      .eq("provider", "garmin")
      .maybeSingle(),
  ]);
  if (health.error) return { ok: false };
  return {
    ok: true,
    days: (health.data ?? []).map(mapHealthRow),
    lastSuccessAt: (connection.data?.last_success_at as string | null) ?? null,
  };
}

/** Home dashboard: 35 days of health + activities (for the readiness components). */
export async function readRecentTraining(today: string): Promise<
  | { ok: true; health: HealthDay[]; activities: Activity[]; coverageFrom: string | null; lastSuccessAt: string | null }
  | { ok: false }
> {
  const supabase = await createClient();
  const from = addDays(today, -34);
  const [health, activities, connection] = await Promise.all([
    supabase.from("health_daily").select("*").gte("local_date", from).order("local_date", { ascending: true }).limit(60),
    supabase.from("activities").select("*").gte("local_date", from).order("start_at", { ascending: true }).limit(500),
    supabase.from("integration_connections").select("last_success_at, coverage_start").eq("provider", "garmin").maybeSingle(),
  ]);
  if (health.error || activities.error) return { ok: false };
  return {
    ok: true,
    health: (health.data ?? []).map(mapHealthRow),
    activities: (activities.data ?? []).map(mapActivityRow),
    coverageFrom: (connection.data?.coverage_start as string | null) ?? null,
    lastSuccessAt: (connection.data?.last_success_at as string | null) ?? null,
  };
}
