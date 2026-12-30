import { describe, expect, it } from "vitest";
import { buildDemoRoutines } from "@/features/routine/demo-data";
import { checkinKey, checkinSet, dayProgress, isScheduled, isoWeekday, matchPreset, normalizeWeekdays, routinesFor, weekDates } from "@/features/routine/routine";
import { routineCheckinSchema, routineInputSchema, routinePatchSchema } from "@/features/routine/schemas";
import type { Routine } from "@/features/routine/types";

const r = (extra: Partial<Routine>): Routine => ({ id: "a", title: "T", weekdays: [1], startTime: null, notes: null, archived: false, createdAt: "x", ...extra });

describe("routine schedule", () => {
  it("computes ISO weekdays independent of the machine zone", () => {
    expect(isoWeekday("2026-12-28")).toBe(1); // Monday
    expect(isoWeekday("2026-12-30")).toBe(3);
    expect(isoWeekday("2027-01-03")).toBe(7); // Sunday
  });
  it("repeats on selected weekdays only, never when archived", () => {
    const mon = r({ weekdays: [1, 3] });
    expect(isScheduled(mon, "2026-12-28")).toBe(true);
    expect(isScheduled(mon, "2026-12-29")).toBe(false);
    expect(isScheduled(mon, "2027-01-04")).toBe(true); // next Monday: replicates by itself
    expect(isScheduled({ ...mon, archived: true }, "2026-12-28")).toBe(false);
  });
  it("orders a day: timed by time, then untimed by title", () => {
    const list = routinesFor([r({ id: "1", title: "B" }), r({ id: "2", title: "Z", startTime: "09:00" }), r({ id: "3", title: "A", startTime: "07:00" }), r({ id: "4", title: "A" })], "2026-12-28");
    expect(list.map((x) => x.id)).toEqual(["3", "2", "4", "1"]);
  });
  it("week dates are Monday-first and progress is null when nothing is scheduled", () => {
    expect(weekDates("2026-12-30")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    const routine = r({ weekdays: [2] });
    expect(dayProgress([routine], new Set(), "2026-12-28")).toBeNull();
    const done = checkinSet([{ routineId: "a", localDate: "2026-12-29" }]);
    expect(done.has(checkinKey("a", "2026-12-29"))).toBe(true);
    expect(dayProgress([routine], done, "2026-12-29")).toEqual({ done: 1, total: 1 });
    expect(dayProgress([routine], new Set(), "2026-12-29")).toEqual({ done: 0, total: 1 });
  });
  it("normalizes weekdays and recognises presets", () => {
    expect(normalizeWeekdays([5, 1, 1, 9, 0, 3])).toEqual([1, 3, 5]);
    expect(matchPreset([7, 6])).toBe("weekend");
    expect(matchPreset([1, 2, 3, 4, 5])).toBe("workdays");
    expect(matchPreset([1, 2, 3, 4, 5, 6, 7])).toBe("daily");
    expect(matchPreset([1, 3])).toBeNull();
  });
  it("demo data is relative and labeled synthetic", () => {
    const d = buildDemoRoutines("2026-12-30");
    expect(d.routines.every((x) => x.title.startsWith("Demo:"))).toBe(true);
    expect(d.checkins.map((c) => c.localDate)).toEqual(["2026-12-29", "2026-12-28"]);
  });
});

describe("routine schemas", () => {
  it("requires a title and 1-7 valid, de-duplicated weekdays", () => {
    expect(routineInputSchema.safeParse({ title: "  ", weekdays: [1] }).success).toBe(false);
    expect(routineInputSchema.safeParse({ title: "A", weekdays: [] }).success).toBe(false);
    expect(routineInputSchema.safeParse({ title: "A", weekdays: [0] }).success).toBe(false);
    expect(routineInputSchema.safeParse({ title: "A", weekdays: [8] }).success).toBe(false);
    expect(routineInputSchema.parse({ title: " A ", weekdays: [3, 1, 3] })).toEqual({ title: "A", weekdays: [1, 3], startTime: null, notes: null });
  });
  it("keeps a long description trimmed; empty means none; capped at 4000 chars", () => {
    expect(routineInputSchema.parse({ title: "A", weekdays: [1], notes: "  krok 1\nkrok 2  " }).notes).toBe("krok 1\nkrok 2");
    expect(routineInputSchema.parse({ title: "A", weekdays: [1], notes: "   " }).notes).toBeNull();
    expect(routineInputSchema.safeParse({ title: "A", weekdays: [1], notes: "x".repeat(4001) }).success).toBe(false);
    expect(routinePatchSchema.parse({ notes: "" }).notes).toBeNull();
    expect(routinePatchSchema.parse({ title: "B" }).notes).toBeUndefined();
  });
  it("validates HH:MM start times; patch needs a field", () => {
    expect(routineInputSchema.safeParse({ title: "A", weekdays: [1], startTime: "24:00" }).success).toBe(false);
    expect(routineInputSchema.parse({ title: "A", weekdays: [1], startTime: "07:05" }).startTime).toBe("07:05");
    expect(routinePatchSchema.safeParse({}).success).toBe(false);
    expect(routinePatchSchema.safeParse({ startTime: null }).success).toBe(true);
    expect(routineCheckinSchema.safeParse({ date: "2026-02-30", done: true }).success).toBe(false);
  });
});
