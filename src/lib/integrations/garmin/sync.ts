import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { GarminClient, GarminError } from "./client";
import {
  extractBodyBatteryList,
  extractDailySummaries,
  extractHrvList,
  extractSleepList,
  mapActivity,
  mapBodyBatteryDay,
  mapDailySummary,
  mapHrv,
  mapSleep,
  mapVo2Max,
} from "./mappers";
import { GARMIN_MAX_DAYS, splitRange } from "./windows";
import { writeChangedRows } from "./write-changed";

export type SyncCounts = {
  activities: number;
  sleep: number;
  hrv: number;
  dailySummaries: number;
  bodyBattery: number;
  vo2max: number;
};

export type SyncSource =
  | "activities"
  | "sleep"
  | "hrv"
  | "dailySummaries"
  | "bodyBattery"
  | "vo2max";

export const ALL_SYNC_SOURCES: readonly SyncSource[] = [
  "activities",
  "sleep",
  "hrv",
  "dailySummaries",
  "bodyBattery",
  "vo2max",
];

export type SyncResult = {
  counts: SyncCounts;
  /** Rows fetched from Garmin that already matched the database (not rewritten). */
  unchanged: number;
  /** Sources actually requested in this run. */
  sources: SyncSource[];
  /** Sources that failed for this window; others were still saved. */
  failedSources: string[];
};

const ACTIVITY_PAGE = 100;
const MAX_ACTIVITY_PAGES = 20;

async function settle<T>(
  name: string,
  failed: string[],
  work: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    // Auth/config errors and throttling abort the whole sync (continuing
    // would only burn more requests); other sources keep going.
    if (
      error instanceof GarminError &&
      (error.code === "auth_failed" ||
        error.code === "not_configured" ||
        error.code === "rate_limited" ||
        error.code === "budget_exceeded")
    ) {
      throw error;
    }
    failed.push(name);
    return fallback;
  }
}

/**
 * Imports one inclusive date window. Idempotent: every write is an upsert on
 * a natural key, and each source only writes its own columns, so a failing
 * endpoint never erases data saved by another.
 */
export async function syncGarminWindow(
  supabase: SupabaseClient,
  ownerId: string,
  client: GarminClient,
  from: string,
  to: string,
  sources: readonly SyncSource[] = ALL_SYNC_SOURCES,
): Promise<SyncResult> {
  const wanted = new Set(sources);
  let unchanged = 0;
  const write = async (
    table: string,
    rows: Record<string, unknown>[],
    onConflict: string,
    lookupColumn: string,
  ) => {
    const result = await writeChangedRows(supabase, rows, {
      table,
      onConflict,
      lookupColumn,
      ownerId,
      provider: "garmin",
    });
    unchanged += result.unchanged;
  };
  const counts: SyncCounts = {
    activities: 0,
    sleep: 0,
    hrv: 0,
    dailySummaries: 0,
    bodyBattery: 0,
    vo2max: 0,
  };
  const failed: string[] = [];

  // Activities (parents only: excludeChildren avoids multisport double counts).
  if (wanted.has("activities")) await settle("activities", failed, async () => {
    for (const chunk of splitRange(from, to, GARMIN_MAX_DAYS.activities)) {
      for (let page = 0; page < MAX_ACTIVITY_PAGES; page += 1) {
        const body = await client.get(
          "/activitylist-service/activities/search/activities",
          {
            start: page * ACTIVITY_PAGE,
            limit: ACTIVITY_PAGE,
            startDate: chunk.from,
            endDate: chunk.to,
            excludeChildren: true,
          },
        );
        const list = Array.isArray(body) ? body : [];
        const rows = list
          .map(mapActivity)
          .filter((row): row is NonNullable<typeof row> => row != null)
          .map((row) => ({ ...row, owner_id: ownerId, provider: "garmin" }));
        if (rows.length > 0) {
          await write("activities", rows, "owner_id,provider,external_id", "external_id");
          counts.activities += rows.length;
        }
        if (list.length < ACTIVITY_PAGE) break;
      }
    }
  }, undefined);

  if (wanted.has("sleep")) await settle("sleep", failed, async () => {
    for (const chunk of splitRange(from, to, GARMIN_MAX_DAYS.sleep)) {
      const body = await client.get(
        "/sleep-service/sleep/dailySleepSummariesByDate",
        { startDate: chunk.from, endDate: chunk.to },
      );
      const rows = extractSleepList(body)
        .map(mapSleep)
        .filter((row): row is NonNullable<typeof row> => row != null)
        .map((row) => ({ ...row, owner_id: ownerId, provider: "garmin" }));
      if (rows.length > 0) {
        await write("health_daily", rows, "owner_id,provider,local_date", "local_date");
        counts.sleep += rows.length;
      }
    }
  }, undefined);

  if (wanted.has("hrv")) await settle("hrv", failed, async () => {
    for (const chunk of splitRange(from, to, GARMIN_MAX_DAYS.hrv)) {
      const body = await client.get(
        `/hrv-service/hrv/daily/${chunk.from}/${chunk.to}`,
      );
      const rows = extractHrvList(body)
        .map(mapHrv)
        .filter((row): row is NonNullable<typeof row> => row != null)
        .map((row) => ({ ...row, owner_id: ownerId, provider: "garmin" }));
      if (rows.length > 0) {
        await write("health_daily", rows, "owner_id,provider,local_date", "local_date");
        counts.hrv += rows.length;
      }
    }
  }, undefined);

  if (wanted.has("dailySummaries")) await settle("dailySummaries", failed, async () => {
    for (const chunk of splitRange(from, to, GARMIN_MAX_DAYS.dailySummaries)) {
      const body = await client.get("/usersummary-service/v2/dailysummaries", {
        startDate: chunk.from,
        endDate: chunk.to,
      });
      const rows = extractDailySummaries(body)
        .map(mapDailySummary)
        .filter((row): row is NonNullable<typeof row> => row != null)
        .map((row) => ({ ...row, owner_id: ownerId, provider: "garmin" }));
      if (rows.length > 0) {
        await write("health_daily", rows, "owner_id,provider,local_date", "local_date");
        counts.dailySummaries += rows.length;
      }
    }
  }, undefined);

  if (wanted.has("bodyBattery")) await settle("bodyBattery", failed, async () => {
    for (const chunk of splitRange(from, to, GARMIN_MAX_DAYS.bodyBattery)) {
      const body = await client.get(
        "/wellness-service/wellness/bodyBattery/reports/daily",
        { startDate: chunk.from, endDate: chunk.to },
      );
      const rows = extractBodyBatteryList(body)
        .map(mapBodyBatteryDay)
        .filter((row): row is NonNullable<typeof row> => row != null)
        .map((row) => ({ ...row, owner_id: ownerId, provider: "garmin" }));
      if (rows.length > 0) {
        await write("health_daily", rows, "owner_id,provider,local_date", "local_date");
        counts.bodyBattery += rows.length;
      }
    }
  }, undefined);

  if (wanted.has("vo2max")) await settle("vo2max", failed, async () => {
    for (const chunk of splitRange(from, to, GARMIN_MAX_DAYS.vo2max)) {
      const body = await client.get(
        `/metrics-service/metrics/maxmet/daily/${chunk.from}/${chunk.to}`,
      );
      const list = Array.isArray(body) ? body : [];
      const rows = list
        .flatMap(mapVo2Max)
        .map((row) => ({
          ...row,
          owner_id: ownerId,
          provider: "garmin",
          metric_type: "vo2max",
          unit: "ml/kg/min",
        }));
      if (rows.length > 0) {
        await write(
          "performance_metrics",
          rows,
          "owner_id,provider,metric_type,sport_type,local_date",
          "local_date",
        );
        counts.vo2max += rows.length;
      }
    }
  }, undefined);

  return { counts, unchanged, sources: [...wanted], failedSources: failed };
}

/** Records sync health on the shared integration framework row. */
export async function recordSyncOutcome(
  supabase: SupabaseClient,
  ownerId: string,
  outcome:
    | { ok: true; from: string; to: string; partial: boolean }
    | { ok: false; errorCode: string },
) {
  const now = new Date().toISOString();
  const { data: existing } = await supabase
    .from("integration_connections")
    .select("coverage_start, coverage_end")
    .eq("owner_id", ownerId)
    .eq("provider", "garmin")
    .maybeSingle();

  const base = { owner_id: ownerId, provider: "garmin", last_attempt_at: now };
  if (!outcome.ok) {
    await supabase.from("integration_connections").upsert(
      {
        ...base,
        status: outcome.errorCode === "auth_failed" ? "reauth" : "error",
        last_error_code: outcome.errorCode,
      },
      { onConflict: "owner_id,provider" },
    );
    return;
  }
  const start =
    existing?.coverage_start && existing.coverage_start < outcome.from
      ? existing.coverage_start
      : outcome.from;
  const end =
    existing?.coverage_end && existing.coverage_end > outcome.to
      ? existing.coverage_end
      : outcome.to;
  await supabase.from("integration_connections").upsert(
    {
      ...base,
      status: outcome.partial ? "stale" : "healthy",
      last_success_at: now,
      last_error_code: null,
      // Coverage only widens when the window synced without failed sources.
      ...(outcome.partial ? {} : { coverage_start: start, coverage_end: end }),
    },
    { onConflict: "owner_id,provider" },
  );
}
