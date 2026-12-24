import { describe, expect, it, vi } from "vitest";
import { GarminClient } from "@/lib/integrations/garmin/client";
import {
  backoffMinutes,
  parseBackfill,
  planScheduledSync,
  shouldBackOff,
} from "@/lib/integrations/garmin/schedule";
import { ALL_SYNC_SOURCES, syncGarminWindow } from "@/lib/integrations/garmin/sync";
import { rowUnchanged, writeChangedRows } from "@/lib/integrations/garmin/write-changed";

vi.mock("server-only", () => ({}));

// 2026-12-23 is CET (UTC+1): 06:00Z = 07:00 Warsaw.
const at = (iso: string) => new Date(iso);

describe("planScheduledSync", () => {
  it("skips quiet hours", () => {
    expect(planScheduledSync(at("2026-12-23T22:30:00Z"))).toBeNull(); // 23:30
    expect(planScheduledSync(at("2026-12-23T02:00:00Z"))).toBeNull(); // 03:00
    expect(planScheduledSync(at("2026-12-23T05:59:00Z"))).toBeNull(); // 06:59
  });

  it("runs only the fast tier on ordinary slots", () => {
    const plan = planScheduledSync(at("2026-12-23T10:00:00Z")); // 11:00
    expect(plan?.sources).toEqual(["activities", "dailySummaries", "bodyBattery", "hrv"]);
    expect(plan).toMatchObject({ from: "2026-12-22", to: "2026-12-23" });
  });

  it("adds sleep in the morning slots and VO2max in the evening slot", () => {
    expect(planScheduledSync(at("2026-12-23T06:05:00Z"))?.sources).toContain("sleep"); // 07:05
    expect(planScheduledSync(at("2026-12-23T06:35:00Z"))?.sources).not.toContain("sleep"); // 07:35
    expect(planScheduledSync(at("2026-12-23T20:00:00Z"))?.sources).toContain("vo2max"); // 21:00
    expect(planScheduledSync(at("2026-12-23T20:30:00Z"))?.sources).not.toContain("vo2max");
  });

  it("handles summer time (UTC+2)", () => {
    const plan = planScheduledSync(at("2027-06-19T05:00:00Z")); // 07:00 CEST
    expect(plan?.sources).toContain("sleep");
  });
});

describe("shouldBackOff", () => {
  const now = at("2026-12-23T12:00:00Z");
  it("never retries reauth automatically", () => {
    expect(shouldBackOff({ status: "reauth", last_attempt_at: null, last_error_code: null }, now))
      .toEqual({ skip: true, reason: "reauth" });
  });
  it("waits after a rate limit, then resumes", () => {
    const recent = new Date(now.getTime() - 60 * 60_000).toISOString();
    const old = new Date(now.getTime() - 130 * 60_000).toISOString();
    expect(shouldBackOff({ status: "error", last_attempt_at: recent, last_error_code: "rate_limited" }, now).skip).toBe(true);
    expect(shouldBackOff({ status: "error", last_attempt_at: old, last_error_code: "rate_limited" }, now).skip).toBe(false);
    expect(backoffMinutes("upstream_error")).toBe(60);
  });
  it("does not back off when healthy or unknown", () => {
    expect(shouldBackOff(null, now).skip).toBe(false);
    expect(shouldBackOff({ status: "healthy", last_attempt_at: now.toISOString(), last_error_code: null }, now).skip).toBe(false);
  });
});

describe("rowUnchanged", () => {
  it("ignores timestamp formatting and key order, detects value changes", () => {
    const stored = { a: 1, t: "2026-12-23T06:00:00+00:00", j: { y: 2, x: 1 } };
    expect(rowUnchanged({ a: 1, t: "2026-12-23T06:00:00.000Z", j: { x: 1, y: 2 } }, stored)).toBe(true);
    expect(rowUnchanged({ a: 2 }, stored)).toBe(false);
    expect(rowUnchanged({ a: 1 }, undefined)).toBe(false);
    expect(rowUnchanged({ a: null }, { a: null })).toBe(true);
  });
});

function fakeSupabase(stored: Record<string, unknown>[], failLookup = false) {
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const query: Record<string, unknown> = {};
  query.select = () => query;
  query.eq = () => query;
  query.in = () =>
    Promise.resolve(failLookup ? { data: null, error: { message: "x" } } : { data: stored, error: null });
  return { client: { from: () => ({ ...query, upsert }) } as never, upsert };
}

const opts = {
  table: "health_daily",
  onConflict: "owner_id,provider,local_date",
  lookupColumn: "local_date",
  ownerId: "o",
  provider: "garmin",
};
const row = (steps: number, date = "2026-12-23") => ({
  owner_id: "o", provider: "garmin", local_date: date, steps,
});

describe("writeChangedRows", () => {
  it("skips identical rows and writes only changed ones", async () => {
    const { client, upsert } = fakeSupabase([row(100), row(5, "2026-12-22")]);
    const result = await writeChangedRows(client, [row(100), row(9, "2026-12-22")], opts);
    expect(result).toEqual({ written: 1, unchanged: 1 });
    expect(upsert).toHaveBeenCalledWith([row(9, "2026-12-22")], { onConflict: opts.onConflict });
  });

  it("writes nothing when all rows match", async () => {
    const { client, upsert } = fakeSupabase([row(100)]);
    expect(await writeChangedRows(client, [row(100)], opts)).toEqual({ written: 0, unchanged: 1 });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("falls back to writing everything if the lookup fails", async () => {
    const { client, upsert } = fakeSupabase([], true);
    expect(await writeChangedRows(client, [row(1)], opts)).toEqual({ written: 1, unchanged: 0 });
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});

describe("request budget and source selection", () => {
  it("stops with budget_exceeded once the cap is reached", async () => {
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) =>
      String(url).includes("token") ? new Response("jwt") : new Response("[]"),
    );
    const client = new GarminClient({ apiKey: "k".repeat(12), fetchImpl, sleep: async () => {}, maxRequests: 2 });
    await client.get("/a"); // token + 1 data call = 2 requests
    await expect(client.get("/b")).rejects.toMatchObject({ code: "budget_exceeded" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("only calls endpoints for requested sources", async () => {
    const paths: string[] = [];
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) => {
      const u = String(url);
      if (u.includes("token")) return new Response("jwt");
      paths.push(u);
      return new Response("[]");
    });
    const client = new GarminClient({ apiKey: "k".repeat(12), fetchImpl, sleep: async () => {} });
    const { client: db } = fakeSupabase([]);
    const result = await syncGarminWindow(db, "o", client, "2026-12-22", "2026-12-23", ["hrv"]);
    expect(paths).toHaveLength(1);
    expect(paths[0]).toContain("/hrv-service/");
    expect(result.sources).toEqual(["hrv"]);
    expect(ALL_SYNC_SOURCES).toHaveLength(6);
  });

  it("aborts the run on rate limiting instead of continuing other sources", async () => {
    const fetchImpl = vi.fn(async (url: RequestInfo | URL) =>
      String(url).includes("token") ? new Response("jwt") : new Response("", { status: 429 }),
    );
    const client = new GarminClient({ apiKey: "k".repeat(12), fetchImpl, sleep: async () => {} });
    const { client: db } = fakeSupabase([]);
    await expect(
      syncGarminWindow(db, "o", client, "2026-12-22", "2026-12-23"),
    ).rejects.toMatchObject({ code: "rate_limited" });
  });
});

describe("parseBackfill", () => {
  it("builds a window for valid requests with sleep + bodyBattery by default", () => {
    expect(parseBackfill({ backfillDays: 28 }, "2026-12-24")).toEqual({
      sources: ["sleep", "bodyBattery"],
      from: "2026-11-26",
      to: "2026-12-24",
    });
    expect(parseBackfill({ backfillDays: 7, sources: ["hrv", "hrv"] }, "2026-12-24")).toEqual({
      sources: ["hrv"],
      from: "2026-12-17",
      to: "2026-12-24",
    });
  });

  it("rejects anything else so the normal scheduled plan is used", () => {
    for (const bad of [null, "x", {}, { backfillDays: 0 }, { backfillDays: 29 }, { backfillDays: 1.5 }, { backfillDays: "7" }, { backfillDays: 7, sources: [] }, { backfillDays: 7, sources: ["nope"] }, { backfillDays: 7, sources: "sleep" }])
      expect(parseBackfill(bad, "2026-12-24")).toBeNull();
  });
});
