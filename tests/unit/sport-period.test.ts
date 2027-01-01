import { describe, expect, it } from "vitest";
import { hoursByMonth, inPeriod, last12Period, minutesPerDay, periodMonthIndex, periodMonths, yearPeriod } from "@/features/sport/calculations";
import type { Activity } from "@/features/sport/types";

const act = (localDate: string, elapsedSec: number | null): Activity =>
  ({ id: localDate, localDate, elapsedSec, sport: "running" }) as unknown as Activity;

describe("analytics periods", () => {
  it("last 12 months on New Year's Day spans Feb of last year to Jan of this year (not an empty new year)", () => {
    const p = last12Period("2027-01-01");
    expect(p).toEqual({ from: "2026-02-01", toExclusive: "2027-02-01", startMonth: "2026-02" });
    expect(periodMonths(p)[0]).toBe("2026-02");
    expect(periodMonths(p)[11]).toBe("2027-01");
    expect(inPeriod("2026-12-30", p)).toBe(true);
    expect(inPeriod("2026-01-31", p)).toBe(false);
  });
  it("a calendar year is the same window as before", () => {
    const p = yearPeriod(2026);
    expect(inPeriod("2026-01-01", p)).toBe(true);
    expect(inPeriod("2027-01-01", p)).toBe(false);
    expect(periodMonthIndex("2026-12-15", p)).toBe(11);
  });
  it("month buckets follow the rolling window; plain numbers still mean a year", () => {
    const list = [act("2026-12-30", 3600), act("2027-01-01", 1800), act("2026-01-20", 7200)];
    const rolling = hoursByMonth(list, last12Period("2027-01-01"));
    expect(rolling[10]).toBe(1); // Dec 2026
    expect(rolling[11]).toBe(0.5); // Jan 2027
    expect(rolling.reduce((a, b) => a + b, 0)).toBe(1.5); // Jan 2026 is outside
    expect(hoursByMonth(list, 2026)[0]).toBe(2);
    expect([...minutesPerDay(list, last12Period("2027-01-01")).keys()]).toEqual(["2026-12-30", "2027-01-01"]);
  });
  it("ignores unknown durations instead of counting them as zero", () => {
    expect(minutesPerDay([act("2026-12-30", null)], 2026).size).toBe(0);
  });
});
