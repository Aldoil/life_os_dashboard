import { describe, expect, it } from "vitest";
import {
  addDays,
  averageOf,
  averageWeeklyHours,
  daysUntil,
  longestStreak,
  nextRace,
  summarizeRange,
  weekStartOf,
  weightedPaceSecPerKm,
} from "@/features/sport/calculations";
import { buildDemoSportDataset } from "@/features/sport/demo-data";
import { formatPace } from "@/features/sport/format";
import type { Activity, Race } from "@/features/sport/types";

function activity(overrides: Partial<Activity> & { localDate: string }): Activity {
  return {
    id: `a-${overrides.localDate}-${overrides.sport ?? "running"}`,
    title: "t",
    sport: "running",
    startAt: `${overrides.localDate}T06:00:00Z`,
    elapsedSec: 3600,
    movingSec: 3500,
    distanceM: 10_000,
    avgHr: 140,
    maxHr: 160,
    elevationGainM: null,
    avgPowerW: null,
    sourceType: null,
    trainingEffectAerobic: null,
    trainingEffectAnaerobic: null,
    trainingLoad: null,
    zoneSec: null,
    source: "garmin",
    ...overrides,
  };
}

describe("week boundaries", () => {
  it("starts on Monday and treats next Monday as exclusive", () => {
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14"); // Sunday
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14");
    const sunday = activity({ localDate: "2026-12-20" });
    const monday = activity({ localDate: "2026-12-21" });
    const s = summarizeRange([sunday, monday], "2026-12-14", "2026-12-21");
    expect(s.count).toBe(1);
  });

  it("is stable across the DST change", () => {
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(weekStartOf("2026-03-29")).toBe("2026-03-23");
  });
});

describe("summarizeRange", () => {
  it("does not treat strength as zero distance nor a coverage gap", () => {
    const s = summarizeRange(
      [
        activity({ localDate: "2026-12-14" }),
        activity({ localDate: "2026-12-15", sport: "strength", distanceM: null }),
      ],
      "2026-12-14",
      "2026-12-21",
    );
    expect(s.distanceM).toBe(10_000);
    expect(s.distanceCoverage).toEqual({ known: 1, total: 1 });
  });

  it("reports incomplete elapsed coverage instead of summing nulls as zero", () => {
    const s = summarizeRange(
      [
        activity({ localDate: "2026-12-14" }),
        activity({ localDate: "2026-12-15", elapsedSec: null }),
      ],
      "2026-12-14",
      "2026-12-21",
    );
    expect(s.elapsedSec).toBe(3600);
    expect(s.elapsedCoverage).toEqual({ known: 1, total: 2 });
  });
});

describe("averageWeeklyHours", () => {
  it("excludes the current week and reports the denominator", () => {
    const acts = [
      activity({ localDate: "2026-12-07" }),
      activity({ localDate: "2026-12-14" }),
      activity({ localDate: "2026-12-21" }), // current week
    ];
    const avg = averageWeeklyHours(acts, "2026-12-22", 4, "2026-11-01");
    expect(avg.weeksUsed).toBe(4);
    expect(avg.hours).toBeCloseTo(0.5);
  });

  it("never counts weeks before sync coverage as zero", () => {
    const avg = averageWeeklyHours([], "2026-12-22", 4, "2026-12-10");
    expect(avg.weeksUsed).toBe(1);
    const none = averageWeeklyHours([], "2026-12-22", 4, null);
    expect(none.hours).toBeNull();
  });
});

describe("pace and aggregates", () => {
  it("weights pace by distance, not by activity", () => {
    const pace = weightedPaceSecPerKm([
      activity({ localDate: "2026-12-14", movingSec: 3000, distanceM: 10_000 }),
      activity({ localDate: "2026-12-15", movingSec: 600, distanceM: 1_000 }),
    ]);
    expect(pace).toBeCloseTo(3600 / 11);
  });

  it("is unavailable for zero or missing distance", () => {
    expect(
      weightedPaceSecPerKm([activity({ localDate: "2026-12-14", distanceM: 0 })]),
    ).toBeNull();
    expect(formatPace(null)).toBe("—");
  });

  it("averages only available observations and reports N", () => {
    expect(averageOf([60, null, 70])).toEqual({ value: 65, n: 2 });
    expect(averageOf([null])).toEqual({ value: null, n: 0 });
  });

  it("finds the longest streak", () => {
    const acts = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-05"].map(
      (localDate) => activity({ localDate }),
    );
    expect(longestStreak(acts).days).toBe(3);
  });
});

describe("races", () => {
  const race = (raceDate: string): Race => ({
    id: raceDate,
    title: "r",
    sport: "running",
    raceDate,
    location: null,
    distanceM: null,
    targetTimeSec: null,
    legs: null,
  });

  it("counts today as 0 and gives past races no countdown", () => {
    expect(daysUntil("2026-12-22", "2026-12-22")).toBe(0);
    expect(daysUntil("2026-12-21", "2026-12-22")).toBeNull();
    expect(daysUntil("2026-12-25", "2026-12-22")).toBe(3);
  });

  it("picks the nearest future race", () => {
    const next = nextRace([race("2026-12-01"), race("2027-03-01"), race("2027-01-10")], "2026-12-22");
    expect(next?.raceDate).toBe("2027-01-10");
  });
});

describe("demo dataset", () => {
  it("is deterministic, synthetic-labeled and leaves unknown HRV as null", () => {
    const a = buildDemoSportDataset("2026-12-22");
    const b = buildDemoSportDataset("2026-12-22");
    expect(a.activities).toEqual(b.activities);
    expect(a.provenance.mode).toBe("demo");
    expect(a.health.some((h) => h.hrvMs === null)).toBe(true);
    expect(a.vo2max.cycling).toBeNull();
    expect(a.activities.every((x) => x.localDate <= "2026-12-22")).toBe(true);
  });
});

describe("calendarDays", () => {
  it("pads missing days with null instead of dropping them", async () => {
    const { calendarDays } = await import("@/features/sport/calculations");
    const days = calendarDays(
      [{ localDate: "2026-12-20" } as never],
      "2026-12-22",
      3,
    );
    expect(days.map((d) => d.date)).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(days.map((d) => d.day === null)).toEqual([false, true, true]);
  });
});

describe("compareByKind", () => {
  it("splits generic 'other' by provider type and compares periods", async () => {
    const { compareByKind } = await import("@/features/sport/calculations");
    const rows = compareByKind(
      [
        activity({ localDate: "2026-12-05", sport: "other", sourceType: "squash", elapsedSec: 3600 }),
        activity({ localDate: "2026-11-20", sport: "other", sourceType: "squash", elapsedSec: 1800 }),
        activity({ localDate: "2026-11-21", sport: "other", sourceType: "soccer", elapsedSec: 7200 }),
        activity({ localDate: "2026-10-01", sport: "running" }),
      ],
      [
        { from: "2026-12-01", toExclusive: "2027-01-01" },
        { from: "2026-11-01", toExclusive: "2026-12-01" },
      ],
    );
    expect(rows.map((r) => r.key)).toEqual(["soccer", "squash"]);
    expect(rows.find((r) => r.key === "squash")!.elapsedSec).toEqual([3600, 1800]);
  });
});

describe("activityKind and kindStats", () => {
  it("merges snowboard/ski variants and soccer", async () => {
    const { activityKind } = await import("@/features/sport/calculations");
    expect(activityKind({ sport: "other", sourceType: "resort_snowboarding" })).toBe("snowboard");
    expect(activityKind({ sport: "other", sourceType: "backcountry_snowboarding" })).toBe("snowboard");
    expect(activityKind({ sport: "other", sourceType: "resort_skiing_snowboarding_ws" })).toBe("snowboard");
    expect(activityKind({ sport: "other", sourceType: "resort_skiing" })).toBe("ski");
    expect(activityKind({ sport: "other", sourceType: "soccer" })).toBe("soccer");
    expect(activityKind({ sport: "other", sourceType: null })).toBe("other");
    expect(activityKind({ sport: "running", sourceType: "treadmill_running" })).toBe("running");
  });

  it("computes per-kind stats without inventing unknown values", async () => {
    const { kindStats } = await import("@/features/sport/calculations");
    const stats = kindStats(
      [
        activity({ localDate: "2026-12-14", elapsedSec: 3600, movingSec: 3000, distanceM: 10_000, avgHr: 150 }),
        activity({ localDate: "2026-12-16", elapsedSec: 1800, movingSec: 1800, distanceM: null, avgHr: null }),
        activity({ localDate: "2026-12-16", sport: "cycling", elapsedSec: 9999 }),
      ],
      "running",
      2026,
      "2026-12-22",
    );
    expect(stats.count).toBe(2);
    expect(stats.elapsedSec).toBe(5400);
    expect(stats.distanceM).toBe(10_000);
    expect(stats.distanceKnown).toBe(1);
    expect(stats.avgHr).toEqual({ value: 150, n: 1 });
    expect(stats.paceSecPerKm).toBe(300);
    expect(stats.weekdayCounts[0]).toBe(1); // Monday 14th
    expect(stats.weeks).toHaveLength(12);
    expect(stats.weeks.at(-2)!.hours).toBeCloseTo(1.5);
  });
});

describe("readinessInputs", () => {
  it("builds components from known data only and no baseline without coverage", async () => {
    const { readinessInputs } = await import("@/features/sport/calculations");
    const day = (localDate: string, over: Record<string, unknown> = {}) =>
      ({ localDate, sleepSec: null, sleepScore: null, hrvStatus: null, hrvMs: null, restingHr: null, avgStress: null, ...over }) as never;
    const health = [
      day("2026-12-21", { sleepSec: 27000, sleepScore: 84, restingHr: 50, avgStress: 20 }),
      day("2026-12-22", { hrvStatus: "BALANCED", hrvMs: 60, restingHr: 52 }),
    ];
    const acts = [
      activity({ localDate: "2026-12-20", trainingLoad: 100 }),
      activity({ localDate: "2026-12-10", trainingLoad: 400 }),
    ];
    const noCoverage = readinessInputs(health, acts, "2026-12-22", null);
    expect(noCoverage.sleep).toMatchObject({ score: 84, date: "2026-12-21" });
    expect(noCoverage.hrv).toMatchObject({ status: "BALANCED", ms: 60 });
    expect(noCoverage.load7).toEqual({ sum: 100, withLoad: 1, total: 1 });
    expect(noCoverage.loadBaselineWeekly).toBeNull();
    expect(noCoverage.loadRatio).toBeNull();
    const covered = readinessInputs(health, acts, "2026-12-22", "2025-01-01");
    expect(covered.loadBaselineWeekly).toBe(100);
    expect(covered.loadRatio).toBe(1);
    expect(covered.restingHr).toMatchObject({ latest: 52, n: 2 });
    expect(readinessInputs([], [], "2026-12-22", null).sleep).toBeNull();
  });
});

describe("raceTarget", () => {
  it("sums leg targets only when every leg has one; explicit total wins", async () => {
    const { raceTarget } = await import("@/features/sport/calculations");
    const base: Record<string, unknown> = { id: "r", title: "t", sport: "multisport", raceDate: "2027-06-19", location: null, distanceM: null };
    const legs: Array<{ sport: string; distanceM: number; targetTimeSec: number | null }> = [
      { sport: "swimming", distanceM: 1900, targetTimeSec: 2700 },
      { sport: "cycling", distanceM: 90000, targetTimeSec: 10500 },
      { sport: "running", distanceM: 21100, targetTimeSec: 6600 },
    ];
    expect(raceTarget({ ...base, targetTimeSec: null, legs } as never)).toEqual({ sec: 19800, derived: true });
    expect(raceTarget({ ...base, targetTimeSec: 21000, legs } as never)).toEqual({ sec: 21000, derived: false });
    expect(raceTarget({ ...base, targetTimeSec: null, legs: [{ ...legs[0]!, targetTimeSec: null }, legs[1]!] } as never)).toBeNull();
    expect(raceTarget({ ...base, targetTimeSec: null, legs: null } as never)).toBeNull();
  });
});
