import type { Activity, HealthDay, Race, SportType } from "./types";

/**
 * Pure calculations following docs/modules/sport.md "Calculation contract".
 * All dates are local YYYY-MM-DD strings; arithmetic goes through UTC
 * components so DST never shifts a calendar day.
 */

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y!, m!, d!];
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000,
  );
}

/** Monday of the week containing `date`. */
export function weekStartOf(date: string): string {
  const [y, m, d] = parts(date);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((dow + 6) % 7));
}

export type Coverage = { known: number; total: number };

export type RangeSummary = {
  count: number;
  elapsedSec: number;
  elapsedCoverage: Coverage;
  distanceM: number;
  distanceCoverage: Coverage;
};

/** Range is [from, toExclusive). Strength has no distance and is not a gap. */
export function summarizeRange(
  activities: Activity[],
  from: string,
  toExclusive: string,
  sport?: SportType,
): RangeSummary {
  const inRange = activities.filter(
    (a) =>
      a.localDate >= from &&
      a.localDate < toExclusive &&
      (!sport || a.sport === sport),
  );
  const withElapsed = inRange.filter((a) => a.elapsedSec != null);
  const distanceRelevant = inRange.filter((a) => a.sport !== "strength");
  const withDistance = distanceRelevant.filter((a) => a.distanceM != null);
  return {
    count: inRange.length,
    elapsedSec: withElapsed.reduce((sum, a) => sum + (a.elapsedSec ?? 0), 0),
    elapsedCoverage: { known: withElapsed.length, total: inRange.length },
    distanceM: withDistance.reduce((sum, a) => sum + (a.distanceM ?? 0), 0),
    distanceCoverage: {
      known: withDistance.length,
      total: distanceRelevant.length,
    },
  };
}

export type SportBreakdown = {
  sport: SportType;
  count: number;
  elapsedSec: number;
  distanceM: number | null;
};

/**
 * Display kind of an activity. Canonical sports keep their name; the generic
 * "other" bucket is split by provider type, with near-duplicates merged
 * (all snowboarding variants -> "snowboard", skiing variants -> "ski", ...).
 */
export function activityKind(a: Pick<Activity, "sport" | "sourceType">): string {
  if (a.sport !== "other") return a.sport;
  const k = (a.sourceType ?? "").toLowerCase();
  if (!k) return "other";
  if (k.includes("snowboard")) return "snowboard";
  if (k.includes("ski")) return "ski";
  if (k === "soccer" || k === "football") return "soccer";
  if (k.includes("climb") && !k.includes("stair")) return "climbing";
  if (k.includes("bouldering")) return "climbing";
  if (k.includes("paddle") || k.includes("kayak")) return "paddling";
  if (k.includes("rowing")) return "rowing";
  if (k.includes("yoga")) return "yoga";
  if (k.includes("boating") || k.includes("sailing")) return "boating";
  return k;
}

export type KindRow = {
  key: string;
  sport: SportType;
  sourceType: string | null;
  /** Elapsed seconds per requested period (same order). */
  elapsedSec: number[];
  counts: number[];
};

/**
 * Per-activity-kind elapsed time for several periods at once. Activities mapped
 * to the generic "other" sport keep their provider type (e.g. squash) as the kind.
 */
export function compareByKind(
  activities: Activity[],
  periods: Array<{ from: string; toExclusive: string }>,
): KindRow[] {
  const rows = new Map<string, KindRow>();
  for (const a of activities) {
    const index = periods.findIndex((p) => a.localDate >= p.from && a.localDate < p.toExclusive);
    if (index < 0) continue;
    const key = activityKind(a);
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        sport: a.sport,
        sourceType: a.sport === "other" ? a.sourceType : null,
        elapsedSec: periods.map(() => 0),
        counts: periods.map(() => 0),
      };
      rows.set(key, row);
    }
    row.counts[index]! += 1;
    if (a.elapsedSec != null) row.elapsedSec[index]! += a.elapsedSec;
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.elapsedSec.reduce((x, y) => x + y, 0) - a.elapsedSec.reduce((x, y) => x + y, 0),
  );
}

export function breakdownBySport(
  activities: Activity[],
  from: string,
  toExclusive: string,
): SportBreakdown[] {
  const sports = new Set(
    activities
      .filter((a) => a.localDate >= from && a.localDate < toExclusive)
      .map((a) => a.sport),
  );
  return [...sports]
    .map((sport) => {
      const s = summarizeRange(activities, from, toExclusive, sport);
      return {
        sport,
        count: s.count,
        elapsedSec: s.elapsedSec,
        distanceM:
          sport === "strength" || s.distanceCoverage.known === 0
            ? null
            : s.distanceM,
      };
    })
    .sort((a, b) => b.elapsedSec - a.elapsedSec);
}

export type AverageWeeklyHours = {
  hours: number | null;
  weeksUsed: number;
  weeksRequested: number;
};

/**
 * Average over the last `weeks` COMPLETED calendar weeks (current week is
 * excluded). A week only counts when sync coverage confirms it was observed,
 * so weeks before `coverageFrom` never dilute the average with fake zeros.
 */
export function averageWeeklyHours(
  activities: Activity[],
  today: string,
  weeks: number,
  coverageFrom: string | null,
): AverageWeeklyHours {
  const currentWeek = weekStartOf(today);
  let total = 0;
  let used = 0;
  for (let i = 1; i <= weeks; i += 1) {
    const start = addDays(currentWeek, -7 * i);
    // Only weeks fully inside confirmed coverage count (no partial weeks).
    if (coverageFrom == null || start < coverageFrom) continue;
    const s = summarizeRange(activities, start, addDays(start, 7));
    total += s.elapsedSec;
    used += 1;
  }
  return {
    hours: used === 0 ? null : total / 3600 / used,
    weeksUsed: used,
    weeksRequested: weeks,
  };
}

/** Distance-weighted pace (not a mean of per-activity paces). */
export function weightedPaceSecPerKm(activities: Activity[]): number | null {
  let seconds = 0;
  let meters = 0;
  for (const a of activities) {
    if (a.movingSec != null && a.movingSec > 0 && a.distanceM != null && a.distanceM > 0) {
      seconds += a.movingSec;
      meters += a.distanceM;
    }
  }
  return meters > 0 ? seconds / (meters / 1000) : null;
}

export function paceSecPerKm(movingSec: number | null, distanceM: number | null) {
  if (movingSec == null || distanceM == null || movingSec <= 0 || distanceM <= 0) {
    return null;
  }
  return movingSec / (distanceM / 1000);
}

/** Today = 0; past races have no (negative) countdown. */
export function daysUntil(raceDate: string, today: string): number | null {
  const diff = daysBetween(today, raceDate);
  return diff < 0 ? null : diff;
}

export function nextRace(races: Race[], today: string): Race | null {
  return (
    [...races]
      .filter((race) => race.raceDate >= today)
      .sort((a, b) => a.raceDate.localeCompare(b.raceDate))[0] ?? null
  );
}

/** Average of the available observations only; no interpolation. */
export function averageOf(values: Array<number | null>): {
  value: number | null;
  n: number;
} {
  const known = values.filter((v): v is number => v != null);
  return {
    value: known.length === 0 ? null : known.reduce((a, b) => a + b, 0) / known.length,
    n: known.length,
  };
}

export function lastNDays(health: HealthDay[], today: string, days: number) {
  const from = addDays(today, -(days - 1));
  return health
    .filter((h) => h.localDate >= from && h.localDate <= today)
    .sort((a, b) => a.localDate.localeCompare(b.localDate));
}

/** One entry per calendar day (oldest first); days without a record are null, never interpolated. */
export function calendarDays(health: HealthDay[], today: string, days: number) {
  const byDate = new Map(health.map((h) => [h.localDate, h]));
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1));
    return { date, day: byDate.get(date) ?? null };
  });
}

export function latestHealth(health: HealthDay[]): HealthDay | null {
  return [...health].sort((a, b) => b.localDate.localeCompare(a.localDate))[0] ?? null;
}

/**
 * An analytics window: a calendar year or the rolling last 12 months. `startMonth` (YYYY-MM) is the
 * first of the twelve month buckets used by the per-month charts.
 */
export type Period = { from: string; toExclusive: string; startMonth: string };
export type PeriodLike = number | Period;

export const yearPeriod = (year: number): Period => ({
  from: `${year}-01-01`,
  toExclusive: `${year + 1}-01-01`,
  startMonth: `${year}-01`,
});

/** The current month and the 11 before it (whole months, so the window ends at the end of this month). */
export function last12Period(today: string): Period {
  const thisMonth = today.slice(0, 7);
  const startMonth = shiftMonth(thisMonth, -11);
  return { from: `${startMonth}-01`, toExclusive: `${shiftMonth(thisMonth, 1)}-01`, startMonth };
}

const asPeriod = (p: PeriodLike): Period => (typeof p === "number" ? yearPeriod(p) : p);
export const inPeriod = (date: string, p: PeriodLike): boolean => {
  const { from, toExclusive } = asPeriod(p);
  return date >= from && date < toExclusive;
};
/** Bucket 0..11 of a date inside the period. */
export function periodMonthIndex(date: string, p: PeriodLike): number {
  const { startMonth } = asPeriod(p);
  const [sy, sm] = startMonth.split("-").map(Number);
  return (Number(date.slice(0, 4)) - sy!) * 12 + (Number(date.slice(5, 7)) - sm!);
}
/** The twelve YYYY-MM buckets of a period. */
export const periodMonths = (p: PeriodLike): string[] =>
  Array.from({ length: 12 }, (_, i) => shiftMonth(asPeriod(p).startMonth, i));

export function minutesPerDay(activities: Activity[], period: PeriodLike): Map<string, number> {
  const map = new Map<string, number>();
  for (const a of activities) {
    if (!inPeriod(a.localDate, period) || a.elapsedSec == null) continue;
    map.set(a.localDate, (map.get(a.localDate) ?? 0) + a.elapsedSec / 60);
  }
  return map;
}

export function hoursByMonth(activities: Activity[], period: PeriodLike): number[] {
  const months = Array<number>(12).fill(0);
  for (const a of activities) {
    if (!inPeriod(a.localDate, period) || a.elapsedSec == null) continue;
    months[periodMonthIndex(a.localDate, period)]! += a.elapsedSec / 3600;
  }
  return months;
}

export function longestStreak(activities: Activity[]): {
  days: number;
  from: string | null;
  to: string | null;
} {
  const dates = [...new Set(activities.map((a) => a.localDate))].sort();
  let best = { days: 0, from: null as string | null, to: null as string | null };
  let start: string | null = null;
  let previous: string | null = null;
  let length = 0;
  for (const date of dates) {
    if (previous && daysBetween(previous, date) === 1) {
      length += 1;
    } else {
      start = date;
      length = 1;
    }
    if (length > best.days) best = { days: length, from: start, to: date };
    previous = date;
  }
  return best;
}

export type KindStats = {
  count: number;
  elapsedSec: number;
  distanceM: number | null;
  distanceKnown: number;
  avgElapsedSec: number | null;
  longest: { sec: number; date: string } | null;
  avgHr: { value: number | null; n: number };
  maxHr: number | null;
  elevationM: number | null;
  trainingLoad: number | null;
  paceSecPerKm: number | null;
  speedKmh: number | null;
  hoursByMonth: number[];
  /** Last 12 Monday-based weeks, oldest first. */
  weeks: Array<{ start: string; hours: number }>;
  /** Activity count per weekday, Monday first. */
  weekdayCounts: number[];
};

/** Detailed per-kind statistics for one calendar year (unknown values stay null). */
export function kindStats(
  activities: Activity[],
  kind: string,
  period: PeriodLike,
  today: string,
): KindStats {
  const all = activities.filter((a) => activityKind(a) === kind);
  const inYear = all.filter((a) => inPeriod(a.localDate, period));
  const sum = (values: Array<number | null>) => {
    const known = values.filter((v): v is number => v != null);
    return known.length ? known.reduce((x, y) => x + y, 0) : null;
  };
  const elapsedKnown = inYear.filter((a) => a.elapsedSec != null);
  const elapsedSec = elapsedKnown.reduce((x, a) => x + a.elapsedSec!, 0);
  const longestActivity = [...elapsedKnown].sort((a, b) => b.elapsedSec! - a.elapsedSec!)[0];
  const withDistance = inYear.filter((a) => a.distanceM != null && a.distanceM > 0);
  const distanceM = withDistance.length ? withDistance.reduce((x, a) => x + a.distanceM!, 0) : null;
  const runLike = kind === "running" || kind === "trail_running";
  const movingForDistance = withDistance.filter((a) => a.movingSec != null && a.movingSec > 0);
  const movingSec = movingForDistance.reduce((x, a) => x + a.movingSec!, 0);
  const movingDistance = movingForDistance.reduce((x, a) => x + a.distanceM!, 0);
  const hrs = inYear.map((a) => a.avgHr);
  const weekStart = weekStartOf(today);
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = addDays(weekStart, -7 * (11 - i));
    const end = addDays(start, 7);
    const sec = all
      .filter((a) => a.localDate >= start && a.localDate < end && a.elapsedSec != null)
      .reduce((x, a) => x + a.elapsedSec!, 0);
    return { start, hours: sec / 3600 };
  });
  const weekdayCounts = Array<number>(7).fill(0);
  for (const a of inYear) {
    weekdayCounts[(new Date(`${a.localDate}T00:00:00Z`).getUTCDay() + 6) % 7]! += 1;
  }
  const maxHrs = inYear.map((a) => a.maxHr).filter((v): v is number => v != null);
  return {
    count: inYear.length,
    elapsedSec,
    distanceM,
    distanceKnown: withDistance.length,
    avgElapsedSec: elapsedKnown.length ? elapsedSec / elapsedKnown.length : null,
    longest: longestActivity ? { sec: longestActivity.elapsedSec!, date: longestActivity.localDate } : null,
    avgHr: averageOf(hrs),
    maxHr: maxHrs.length ? Math.max(...maxHrs) : null,
    elevationM: sum(inYear.map((a) => a.elevationGainM)),
    trainingLoad: sum(inYear.map((a) => a.trainingLoad)),
    paceSecPerKm: runLike && movingDistance > 0 ? movingSec / (movingDistance / 1000) : null,
    speedKmh: !runLike && movingDistance > 0 && movingSec > 0 ? movingDistance / 1000 / (movingSec / 3600) : null,
    hoursByMonth: hoursByMonth(inYear, period),
    weeks,
    weekdayCounts,
  };
}

export type Readiness = {
  /** Last night's sleep (today or yesterday), Garmin sleep score + duration. */
  sleep: { score: number | null; sec: number | null; date: string } | null;
  hrv: { status: string | null; ms: number | null; date: string } | null;
  sleep7: { hours: number | null; n: number };
  stress7: { value: number | null; n: number };
  /** Own calculation from Garmin per-activity training load (never Garmin's "acute load"). */
  load7: { sum: number; withLoad: number; total: number } | null;
  loadBaselineWeekly: number | null;
  loadRatio: number | null;
  restingHr: { latest: number; avg28: number | null; delta: number | null; n: number } | null;
};

/**
 * Components similar to a readiness overview, built only from fields the
 * Garmin Personal API exposes. No composite score; unknown stays null.
 */
export function readinessInputs(
  health: HealthDay[],
  activities: Activity[],
  today: string,
  coverageFrom: string | null,
): Readiness {
  const recent = (days: number) => lastNDays(health, today, days);
  const sleepDay = [...recent(2)].reverse().find((h) => h.sleepSec != null) ?? null;
  const hrvDay = [...recent(3)].reverse().find((h) => h.hrvStatus != null || h.hrvMs != null) ?? null;
  const sleep7 = averageOf(recent(7).map((h) => (h.sleepSec != null ? h.sleepSec / 3600 : null)));
  const stress7 = averageOf(recent(7).map((h) => h.avgStress));

  const from7 = addDays(today, -6);
  const week = activities.filter((a) => a.localDate >= from7 && a.localDate <= today);
  const weekLoads = week.map((a) => a.trainingLoad).filter((v): v is number => v != null);
  const load7 = week.length
    ? { sum: weekLoads.reduce((x, y) => x + y, 0), withLoad: weekLoads.length, total: week.length }
    : null;

  const baseFrom = addDays(today, -34);
  const baseTo = addDays(today, -7);
  const covered = coverageFrom != null && coverageFrom <= baseFrom;
  const baseLoads = activities
    .filter((a) => a.localDate >= baseFrom && a.localDate <= baseTo)
    .map((a) => a.trainingLoad)
    .filter((v): v is number => v != null);
  const loadBaselineWeekly = covered && baseLoads.length ? baseLoads.reduce((x, y) => x + y, 0) / 4 : null;
  const loadRatio =
    load7 && load7.withLoad > 0 && loadBaselineWeekly ? load7.sum / loadBaselineWeekly : null;

  const rhrAll = recent(28).filter((h) => h.restingHr != null);
  const latestRhr = [...recent(3)].reverse().find((h) => h.restingHr != null) ?? null;
  const avg28 = averageOf(rhrAll.map((h) => h.restingHr));
  return {
    sleep: sleepDay ? { score: sleepDay.sleepScore, sec: sleepDay.sleepSec, date: sleepDay.localDate } : null,
    hrv: hrvDay ? { status: hrvDay.hrvStatus, ms: hrvDay.hrvMs, date: hrvDay.localDate } : null,
    sleep7: { hours: sleep7.value, n: sleep7.n },
    stress7: { value: stress7.value, n: stress7.n },
    load7,
    loadBaselineWeekly,
    loadRatio,
    restingHr: latestRhr
      ? {
          latest: latestRhr.restingHr!,
          avg28: avg28.value,
          delta: avg28.value != null ? latestRhr.restingHr! - avg28.value : null,
          n: avg28.n,
        }
      : null,
  };
}

/** Elapsed hours per activity kind and month (index 0 = January) for one year. */
export function hoursByMonthAndKind(activities: Activity[], period: PeriodLike): Map<string, number[]> {
  const result = new Map<string, number[]>();
  for (const a of activities) {
    if (!inPeriod(a.localDate, period) || a.elapsedSec == null) continue;
    const key = activityKind(a);
    const months = result.get(key) ?? Array<number>(12).fill(0);
    months[periodMonthIndex(a.localDate, period)]! += a.elapsedSec / 3600;
    result.set(key, months);
  }
  return result;
}

/**
 * Overall race target: the explicit one if set, otherwise the sum of the legs
 * when every leg has a target (transitions are not included in a derived sum).
 */
export function raceTarget(race: Race): { sec: number; derived: boolean } | null {
  if (race.targetTimeSec != null) return { sec: race.targetTimeSec, derived: false };
  const legs = race.legs;
  if (legs && legs.length > 0 && legs.every((leg) => leg.targetTimeSec != null)) {
    return { sec: legs.reduce((sum, leg) => sum + leg.targetTimeSec!, 0), derived: true };
  }
  return null;
}

/** `YYYY-MM` shifted by whole months (can be negative). */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Monday-first calendar weeks (7 ISO dates each) covering every day of `month`. */
export function monthWeeks(month: string): string[][] {
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const weeks: string[][] = [];
  let cursor = weekStartOf(`${month}-01`);
  while (cursor <= last) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(cursor, i)));
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

/** Valid `YYYY-MM` string or null. */
export function parseMonth(value: string | undefined): string | null {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null;
  return value;
}

/** How far from the wake-up / bedtime a Body Battery sample may be to count (samples are sparse). */
export const BODY_BATTERY_TOLERANCE_MIN = 180;
const BED_GRACE_MIN = 10;

export type BatteryPoint = {
  value: number;
  /** ISO UTC time of the sample. */
  at: string;
  /** Minutes between the sample and the wake-up / bedtime it stands for (signed: sample − event). */
  offsetMin: number;
};

export type BatteryDayEdges = {
  /** Wake-up and the sleep that follows this day (ISO UTC), when known. */
  wakeAt: string | null;
  bedAt: string | null;
  /** Body Battery right after waking up (nearest sample within tolerance). */
  start: BatteryPoint | null;
  /** Body Battery right before going to sleep; for today, the latest sample so far. */
  end: BatteryPoint | null;
  /** True when the day is not over: `end` is the latest sample, not a pre-sleep value. */
  endOngoing: boolean;
};

/**
 * Body Battery "after sleep" and "before sleep" for each day, from the sleep
 * window and the sparse samples (works when the night crosses midnight):
 * day D starts at the wake-up of D's sleep and ends at the fall-asleep time of
 * the sleep recorded for D+1. Nothing is interpolated: with no sample within
 * tolerance the value stays null. `today` is the only day allowed to be ongoing.
 */
export function bodyBatteryEdges(
  health: HealthDay[],
  today: string,
): Map<string, BatteryDayEdges> {
  const toleranceMs = BODY_BATTERY_TOLERANCE_MIN * 60_000;
  const samples = [
    ...new Map(
      health.flatMap((d) => d.bodyBatterySamples ?? []).map((s) => [s[0], s] as const),
    ).values(),
  ].sort((a, b) => a[0] - b[0]);
  const byDate = new Map(health.map((d) => [d.localDate, d]));
  const point = (sample: [number, number], eventMs: number): BatteryPoint => ({
    value: sample[1],
    at: new Date(sample[0]).toISOString(),
    offsetMin: Math.round((sample[0] - eventMs) / 60_000),
  });

  const result = new Map<string, BatteryDayEdges>();
  for (const day of health) {
    const wakeMs = day.sleepEndAt ? Date.parse(day.sleepEndAt) : NaN;
    const bedIso = byDate.get(addDays(day.localDate, 1))?.sleepStartAt ?? null;
    const bedMs = bedIso ? Date.parse(bedIso) : NaN;
    const hasWake = Number.isFinite(wakeMs);
    const hasBed = Number.isFinite(bedMs);

    let start: BatteryPoint | null = null;
    if (hasWake) {
      const near = samples
        .filter((s) => Math.abs(s[0] - wakeMs) <= toleranceMs)
        .sort((a, b) => Math.abs(a[0] - wakeMs) - Math.abs(b[0] - wakeMs))[0];
      start = near ? point(near, wakeMs) : null;
    }

    let end: BatteryPoint | null = null;
    let endOngoing = false;
    if (hasWake && hasBed) {
      const before = samples
        .filter(
          (s) =>
            s[0] > wakeMs &&
            s[0] <= bedMs + BED_GRACE_MIN * 60_000 &&
            s[0] >= bedMs - toleranceMs,
        )
        .sort((a, b) => Math.abs(a[0] - bedMs) - Math.abs(b[0] - bedMs))[0];
      end = before ? point(before, bedMs) : null;
    } else if (hasWake && day.localDate === today) {
      const latest = [...samples].reverse().find((s) => s[0] > wakeMs);
      end = latest ? point(latest, wakeMs) : null;
      endOngoing = end != null;
    }

    result.set(day.localDate, {
      wakeAt: hasWake ? new Date(wakeMs).toISOString() : null,
      bedAt: hasBed ? new Date(bedMs).toISOString() : null,
      start,
      end,
      endOngoing,
    });
  }
  return result;
}
