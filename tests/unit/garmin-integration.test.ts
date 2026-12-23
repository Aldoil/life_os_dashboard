import { describe, expect, it, vi } from "vitest";
import { GarminClient, GarminError, backoffDelayMs } from "@/lib/integrations/garmin/client";
import {
  canonicalSport,
  extractDailySummaries,
  extractHrvList,
  extractSleepList,
  mapActivity,
  mapBodyBatteryDay,
  mapDailySummary,
  mapHrv,
  mapSleep,
  mapVo2Max,
} from "@/lib/integrations/garmin/mappers";
import { splitRange } from "@/lib/integrations/garmin/windows";
import { parseTargetTime, raceInputSchema, syncWindowSchema } from "@/features/sport/schemas";
import { mapActivityRow } from "@/features/sport/read-live-data";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

// Synthetic payloads shaped like the documented fields; no real data.
const baseActivity = {
  activityId: 1001,
  activityName: "Morning run",
  startTimeLocal: "2026-12-20 07:31:02",
  startTimeGMT: "2026-12-20 06:31:02",
  activityType: { typeKey: "running" },
  distance: 10000,
  duration: 3000,
  elapsedDuration: 3100,
  movingDuration: 2980,
  averageHR: 150,
  maxHR: 175,
  hrTimeInZone_1: 100,
  hrTimeInZone_2: 600,
  hrTimeInZone_3: 1200,
  hrTimeInZone_4: 900,
  hrTimeInZone_5: 200,
};

describe("mapActivity", () => {
  it("maps a run with zones", () => {
    const row = mapActivity(baseActivity)!;
    expect(row.external_id).toBe("1001");
    expect(row.sport_type).toBe("running");
    expect(row.local_date).toBe("2026-12-20");
    expect(row.start_at).toBe("2026-12-20T06:31:02Z");
    expect(row.zone_sec).toEqual([100, 600, 1200, 900, 200]);
  });

  it("turns zero distance/HR into null and unknown zones into null", () => {
    const row = mapActivity({
      ...baseActivity,
      activityType: { typeKey: "strength_training" },
      distance: 0,
      averageHR: 0,
      hrTimeInZone_3: null,
    })!;
    expect(row.distance_m).toBeNull();
    expect(row.avg_hr).toBeNull();
    expect(row.zone_sec).toBeNull();
  });

  it("maps unknown types to other but keeps the source type", () => {
    const row = mapActivity({ ...baseActivity, activityType: { typeKey: "resort_snowboarding" } })!;
    expect(row.sport_type).toBe("other");
    expect(row.source_type).toBe("resort_snowboarding");
    expect(canonicalSport(undefined)).toBe("other");
  });

  it("rejects payloads without id or start", () => {
    expect(mapActivity({ foo: 1 })).toBeNull();
    expect(mapActivity({ activityId: 1 })).toBeNull();
  });
});

describe("health mappers", () => {
  it("skips nights without sleep instead of storing zero", () => {
    expect(mapSleep({ calendarDate: "2026-12-20", sleepTimeSeconds: 0 })).toBeNull();
    const row = mapSleep({
      calendarDate: "2026-12-20",
      sleepTimeSeconds: 27000,
      sleepScores: { overall: { value: 81 } },
    })!;
    expect(row.sleep_sec).toBe(27000);
    expect(row.sleep_score).toBe(81);
    expect(row.deep_sec).toBeNull();
  });

  it("maps HRV with baseline and skips empty values", () => {
    expect(mapHrv({ calendarDate: "2026-12-20", lastNightAvg: null })).toBeNull();
    const row = mapHrv({
      calendarDate: "2026-12-20",
      lastNightAvg: 52.4,
      status: "BALANCED",
      baseline: { balancedLow: 45, balancedUpper: 60 },
    })!;
    expect(row).toMatchObject({ hrv_ms: 52, hrv_baseline_low: 45, hrv_baseline_high: 60 });
  });

  it("keeps unmeasured stress (-1) and out-of-range values as null", () => {
    const row = mapDailySummary({
      calendarDate: "2026-12-20",
      heartRate: { restingValue: 52 },
      stress: { avgLevel: -1 },
      bodyBattery: { minValue: 10, maxValue: 90, latestValue: 40 },
      wellnessChronology: { endTimestampGmt: "2026-12-20 21:00:00" },
    })!;
    expect(row.avg_stress).toBeNull();
    expect(row.resting_hr).toBe(52);
    expect(row.body_battery_at).toBe("2026-12-20T21:00:00Z");
    const none = mapDailySummary({ calendarDate: "2026-12-21", bodyBattery: { latestValue: null } })!;
    expect(none.body_battery_latest).toBeNull();
    expect(none.body_battery_at).toBeNull();
  });

  it("maps steps with goal and distance; zero steps is unknown, not a measured zero", () => {
    const row = mapDailySummary({
      calendarDate: "2026-12-20",
      movement: { steps: { value: 6224, goal: 7930, distanceInMeters: 5300 } },
    })!;
    expect(row).toMatchObject({ steps: 6224, step_goal: 7930, step_distance_m: 5300 });
    const none = mapDailySummary({
      calendarDate: "2026-12-21",
      movement: { steps: { value: 0, goal: 7930, distanceInMeters: 0 } },
    })!;
    expect(none.steps).toBeNull();
    expect(none.step_distance_m).toBeNull();
    expect(mapDailySummary({ calendarDate: "2026-12-22" })!.steps).toBeNull();
  });

  it("extracts lists from the documented wrappers", () => {
    expect(extractSleepList({ dailySleepDTOs: [1] })).toEqual([1]);
    expect(extractHrvList({ hrvSummaries: [2] })).toEqual([2]);
    expect(extractDailySummaries({ data: [3] })).toEqual([3]);
    expect(extractHrvList(null)).toEqual([]);
  });

  it("maps VO2max and leaves a missing cycling value out", () => {
    const rows = mapVo2Max({ generic: { calendarDate: "2026-12-20", vo2MaxPreciseValue: 52.34, sport: "RUNNING" } });
    expect(rows).toEqual([{ sport_type: "running", local_date: "2026-12-20", value: 52.3 }]);
    expect(mapVo2Max({})).toEqual([]);
  });
});

describe("splitRange", () => {
  it("splits inclusively into chunks within the limit", () => {
    const chunks = splitRange("2026-01-01", "2026-04-10", 90);
    expect(chunks).toEqual([
      { from: "2026-01-01", to: "2026-03-31" },
      { from: "2026-04-01", to: "2026-04-10" },
    ]);
    expect(splitRange("2026-01-05", "2026-01-01", 28)).toEqual([]);
  });
});

describe("GarminClient", () => {
  const noSleep = async () => {};

  it("mints a token once, sends it as Bearer and never exposes the key", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) =>
      String(url).includes("personal-api-key/token")
        ? new Response("jwt-token-value")
        : new Response(JSON.stringify([{ ok: 1 }])),
    );
    const client = new GarminClient({ apiKey: "secret-key-123", fetchImpl: fetchImpl as never, sleep: noSleep });
    await client.get("/x", { a: 1 });
    await client.get("/y");
    const tokenCalls = fetchImpl.mock.calls.filter(([u]) => String(u).includes("token"));
    expect(tokenCalls).toHaveLength(1);
    const calls = fetchImpl.mock.calls as unknown as Array<[string, RequestInit]>;
    expect(String(calls[1]![0])).toContain("/x?a=1");
    expect(calls[1]![1].headers).toMatchObject({ Authorization: "Bearer jwt-token-value" });
  });

  it("fails fast without a key", async () => {
    const client = new GarminClient({ apiKey: undefined, sleep: noSleep });
    await expect(client.get("/x")).rejects.toMatchObject({ code: "not_configured" });
  });

  it("maps 401 to auth_failed without retrying", async () => {
    const fetchImpl = vi.fn(async () => new Response("no", { status: 401 }));
    const client = new GarminClient({ apiKey: "k", fetchImpl: fetchImpl as never, sleep: noSleep });
    await expect(client.get("/x")).rejects.toBeInstanceOf(GarminError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries 429 up to 3 attempts then reports rate_limited", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) =>
      String(url).includes("token") ? new Response("jwt") : new Response("slow", { status: 429 }),
    );
    const client = new GarminClient({ apiKey: "k", fetchImpl: fetchImpl as never, sleep: noSleep });
    await expect(client.get("/x")).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetchImpl).toHaveBeenCalledTimes(1 + 3);
  });

  it("caps backoff and honours Retry-After", () => {
    expect(backoffDelayMs(0, "2")).toBe(2000);
    expect(backoffDelayMs(0, "999")).toBe(8000);
    expect(backoffDelayMs(10, null)).toBe(8000);
  });
});

describe("sport schemas", () => {
  const schema = syncWindowSchema("2026-12-22");
  it("accepts a bounded past window and rejects abuse", () => {
    expect(schema.safeParse({ from: "2026-10-01", to: "2026-12-22" }).success).toBe(true);
    expect(schema.safeParse({ from: "2026-01-01", to: "2026-12-22" }).success).toBe(false);
    expect(schema.safeParse({ from: "2026-12-10", to: "2026-12-23" }).success).toBe(false);
    expect(schema.safeParse({ from: "2026-12-10", to: "2026-12-01" }).success).toBe(false);
    expect(schema.safeParse({ from: "2010-01-01", to: "2010-02-01" }).success).toBe(false);
  });

  it("validates races and target times", () => {
    expect(raceInputSchema.safeParse({ title: " ", raceDate: "2027-05-01" }).success).toBe(false);
    const ok = raceInputSchema.parse({ title: "Półmaraton", raceDate: "2027-05-01", location: "" });
    expect(ok.location).toBeNull();
    const tri = raceInputSchema.parse({
      title: "70.3",
      sport: "multisport",
      raceDate: "2027-06-19",
      legs: [
        { sport: "swimming", distanceKm: 1.9, targetTimeSec: 2400 },
        { sport: "cycling", distanceKm: 90 },
      ],
    });
    expect(tri.legs).toHaveLength(2);
    expect(
      raceInputSchema.safeParse({ title: "x", raceDate: "2027-06-19", legs: [{ sport: "strength" }] }).success,
    ).toBe(false);
    expect(parseTargetTime("1:40:00")).toBe(6000);
    expect(parseTargetTime("2:55")).toBe(10500); // h:mm
    expect(parseTargetTime("0:45")).toBe(2700);
    expect(parseTargetTime("abc")).toBeNull();
    expect(parseTargetTime("1:75:00")).toBeNull();
  });
});

describe("mapActivityRow", () => {
  it("keeps unknown values null rather than zero", () => {
    const a = mapActivityRow({ id: "u", title: "t", sport_type: "weird", start_at: "x", local_date: "2026-12-20", distance_m: null, zone_sec: null });
    expect(a.sport).toBe("other");
    expect(a.distanceM).toBeNull();
    expect(a.avgHr).toBeNull();
    expect(a.zoneSec).toBeNull();
  });
});

describe("mapBodyBatteryDay", () => {
  const day = (values: Array<[number, number | null]>) => ({
    date: "2026-12-22",
    charged: 30,
    drained: 55,
    bodyBatteryValuesArray: values,
  });
  it("keeps valid samples sorted by time with charged/drained totals", () => {
    const row = mapBodyBatteryDay(
      day([
        [1_766_430_000_000, 35],
        [1_766_380_800_000, 80],
        [1_766_400_000_000, null],
        [1_766_410_000_000, 140],
      ]),
    )!;
    expect(row.body_battery_samples).toEqual([
      [1_766_380_800_000, 80],
      [1_766_430_000_000, 35],
    ]);
    expect(row).toMatchObject({ local_date: "2026-12-22", body_battery_charged: 30, body_battery_drained: 55 });
  });
  it("keeps unknown as null", () => {
    const empty = mapBodyBatteryDay({ date: "2026-12-22", bodyBatteryValuesArray: [] })!;
    expect(empty.body_battery_samples).toBeNull();
    expect(empty.body_battery_charged).toBeNull();
    expect(mapBodyBatteryDay({ nope: 1 })).toBeNull();
  });
});

describe("mapSleep window", () => {
  it("maps fall-asleep and wake-up epoch times to ISO UTC", () => {
    const row = mapSleep({
      calendarDate: "2026-12-22",
      sleepTimeSeconds: 27000,
      sleepStartTimestampGMT: 1_766_370_000_000,
      sleepEndTimestampGMT: 1_766_397_000_000,
    })!;
    expect(row.sleep_start_at).toBe(new Date(1_766_370_000_000).toISOString().replace(".000Z", "Z"));
    expect(row.sleep_end_at).toBe(new Date(1_766_397_000_000).toISOString().replace(".000Z", "Z"));
    expect(mapSleep({ calendarDate: "2026-12-22", sleepTimeSeconds: 100 })!.sleep_start_at).toBeNull();
  });
});
