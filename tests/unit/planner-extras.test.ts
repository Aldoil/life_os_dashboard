import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { dropTimeFromOffset, movePatch, todoEvents } from "@/features/planner/calendar";
import { todoInputSchema, todoPatchSchema } from "@/features/planner/schemas";
import { nextOccurrence } from "@/features/planner/todos";
import type { TodoItem } from "@/features/planner/types";
import { checkinMap, dueToday, habitStreak, lastDays, weekCount, weekMet, weeklyGoal } from "@/features/habits/habits";
import { checkinSchema, habitInputSchema, habitPatchSchema } from "@/features/habits/schemas";
import { mapHabitRow } from "@/features/habits/read-habits";
import type { Habit } from "@/features/habits/types";
import { isDue, partitionReminders, remindersForToday, snoozeTarget } from "@/features/reminders/reminders";
import { reminderInputSchema, reminderPatchSchema } from "@/features/reminders/schemas";
import { mapReminderRow } from "@/features/reminders/read-reminders";
import type { Reminder } from "@/features/reminders/types";
import { buildWeeklyReview } from "@/features/review/review";
import { weeklyNoteSchema } from "@/features/review/schemas";
import { placeInputSchema, placePatchSchema } from "@/features/places/schemas";
import { isoToZonedLocal, zonedLocalToIso } from "@/lib/dates";
import type { Activity } from "@/features/sport/types";

const todo = (id: string, extra: Partial<TodoItem> = {}): TodoItem => ({
  id, title: id, description: null, people: [], category: null, place: null, dueDate: null, dueTime: null, priority: "normal",
  recurrence: "none", durationMin: null, goalId: null, status: "todo", completedAt: null, createdAt: "2026-12-01T00:00:00Z", ...extra,
});

describe("recurring to-dos", () => {
  it("advances daily and weekly from the due date", () => {
    expect(nextOccurrence("2026-12-24", "daily", "2026-12-24")).toBe("2026-12-25");
    expect(nextOccurrence("2026-12-24", "weekly", "2026-12-24")).toBe("2026-12-31");
  });

  it("clamps monthly to the month length (and across a year)", () => {
    expect(nextOccurrence("2026-01-31", "monthly", "2026-01-31")).toBe("2026-02-28");
    expect(nextOccurrence("2028-01-31", "monthly", "2028-01-31")).toBe("2028-02-29");
    expect(nextOccurrence("2026-12-15", "monthly", "2026-12-15")).toBe("2027-01-15");
  });

  it("skips occurrences that are already past when completed late", () => {
    expect(nextOccurrence("2026-12-01", "weekly", "2026-12-24")).toBe("2026-12-29");
    expect(nextOccurrence("2026-12-01", "daily", "2026-12-24")).toBe("2026-12-25");
    // Completed early: next is relative to the due date, not to today.
    expect(nextOccurrence("2026-12-30", "weekly", "2026-12-24")).toBe("2027-01-06");
  });

  it("validates recurrence and duration against date and time", () => {
    expect(todoInputSchema.safeParse({ title: "x", recurrence: "weekly" }).success).toBe(false);
    expect(todoInputSchema.safeParse({ title: "x", recurrence: "weekly", dueDate: "2026-12-24" }).success).toBe(true);
    expect(todoInputSchema.safeParse({ title: "x", dueDate: "2026-12-24", durationMin: 30 }).success).toBe(false);
    expect(todoInputSchema.parse({ title: "x", dueDate: "2026-12-24", dueTime: "10:00", durationMin: 30 }).durationMin).toBe(30);
    expect(todoInputSchema.safeParse({ title: "x", dueDate: "2026-12-24", dueTime: "10:00", durationMin: 3 }).success).toBe(false);
    expect(todoInputSchema.safeParse({ title: "x", recurrence: "yearly", dueDate: "2026-12-24" }).success).toBe(false);
    expect(todoPatchSchema.parse({ durationMin: null }).durationMin).toBeNull();
    expect(todoPatchSchema.parse({ recurrence: "none" }).recurrence).toBe("none");
  });

  it("uses the stored duration for the calendar block and clamps at the end of day", () => {
    const [e] = todoEvents([todo("a", { dueDate: "2026-12-24", dueTime: "10:00", durationMin: 90 })]);
    expect(e).toMatchObject({ startTime: "10:00", endTime: "11:30" });
    const [late] = todoEvents([todo("b", { dueDate: "2026-12-24", dueTime: "23:30", durationMin: 120 })]);
    expect(late!.endTime).toBe("23:59");
  });
});

describe("drag and drop helpers", () => {
  it("maps a drop position to a snapped time of day", () => {
    // 18 hours (06:00-24:00) over 792 px: 44 px per hour.
    expect(dropTimeFromOffset(0, 792, 6)).toBe("06:00");
    expect(dropTimeFromOffset(44 * 4, 792, 6)).toBe("10:00");
    expect(dropTimeFromOffset(44 * 4 + 5, 792, 6)).toBe("10:00"); // ~7 min -> snaps down to 10:00
    expect(dropTimeFromOffset(44 * 4 + 14, 792, 6)).toBe("10:15");
    expect(dropTimeFromOffset(5000, 792, 6)).toBe("23:45");
    expect(dropTimeFromOffset(-30, 792, 6)).toBe("06:00");
    expect(dropTimeFromOffset(10, 0, 6)).toBe("06:00");
  });

  it("builds a move patch that keeps, clears or sets the time", () => {
    expect(movePatch("2026-12-25", undefined)).toEqual({ dueDate: "2026-12-25" });
    expect(movePatch("2026-12-25", null)).toEqual({ dueDate: "2026-12-25", dueTime: null });
    expect(movePatch("2026-12-25", "14:30")).toEqual({ dueDate: "2026-12-25", dueTime: "14:30" });
  });
});

describe("habits", () => {
  const daily: Habit = { id: "d", title: "Water", cadence: "daily", weeklyTarget: null, archived: false, createdAt: "2026-01-01T00:00:00Z" };
  const weekly: Habit = { id: "w", title: "Stretch", cadence: "weekly", weeklyTarget: 3, archived: false, createdAt: "2026-01-01T00:00:00Z" };
  const TODAY = "2026-12-24"; // Thursday; week starts 2026-12-21
  const set = (...dates: string[]) => new Set(dates);

  it("computes a daily streak and does not break it before today is over", () => {
    expect(habitStreak(daily, set("2026-12-24", "2026-12-23", "2026-12-22"), TODAY)).toBe(3);
    expect(habitStreak(daily, set("2026-12-23", "2026-12-22"), TODAY)).toBe(2); // today still open
    expect(habitStreak(daily, set("2026-12-22"), TODAY)).toBe(0); // yesterday missed
    expect(habitStreak(daily, set(), TODAY)).toBe(0);
  });

  it("computes a weekly streak over Monday-first weeks", () => {
    const met = set("2026-12-21", "2026-12-22", "2026-12-23"); // this week met (3)
    const prev = set("2026-12-14", "2026-12-15", "2026-12-16");
    expect(habitStreak(weekly, new Set([...met, ...prev]), TODAY)).toBe(2);
    expect(habitStreak(weekly, new Set([...prev]), TODAY)).toBe(1); // current week unmet does not break yet
    expect(habitStreak(weekly, set("2026-12-14"), TODAY)).toBe(0);
    expect(weekCount(met, "2026-12-21")).toBe(3);
    expect(weekMet(weekly, met, "2026-12-21")).toBe(true);
    expect(weeklyGoal(daily)).toBe(7);
  });

  it("ignores future check-ins and lists habits still due today", () => {
    const map = checkinMap([{ habitId: "d", localDate: "2026-12-25" }, { habitId: "d", localDate: "2026-12-23" }], TODAY);
    expect([...map.get("d")!]).toEqual(["2026-12-23"]);
    expect(dueToday([daily, weekly], map, TODAY).map((h) => h.id)).toEqual(["d", "w"]);
    const done = checkinMap([{ habitId: "d", localDate: TODAY }, ...["21", "22", "23"].map((d) => ({ habitId: "w", localDate: `2026-12-${d}` }))], TODAY);
    expect(dueToday([daily, weekly], done, TODAY)).toEqual([]);
    expect(dueToday([{ ...daily, archived: true }], map, TODAY)).toEqual([]);
  });

  it("returns the last n days oldest first", () => {
    expect(lastDays("2026-12-24", 3)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
  });

  it("validates habit and check-in payloads", () => {
    expect(habitInputSchema.safeParse({ title: "x", cadence: "daily" }).success).toBe(true);
    expect(habitInputSchema.safeParse({ title: "x", cadence: "daily", weeklyTarget: 3 }).success).toBe(false);
    expect(habitInputSchema.safeParse({ title: "x", cadence: "weekly" }).success).toBe(false);
    expect(habitInputSchema.safeParse({ title: "x", cadence: "weekly", weeklyTarget: 8 }).success).toBe(false);
    expect(habitPatchSchema.safeParse({ cadence: "weekly" }).success).toBe(false);
    expect(habitPatchSchema.safeParse({ cadence: "weekly", weeklyTarget: 2 }).success).toBe(true);
    expect(habitPatchSchema.safeParse({ weeklyTarget: 2 }).success).toBe(false);
    expect(habitPatchSchema.parse({ archived: true }).archived).toBe(true);
    expect(checkinSchema.safeParse({ date: "2026-02-30", done: true }).success).toBe(false);
    expect(checkinSchema.safeParse({ date: "2026-12-24", done: "yes" }).success).toBe(false);
    expect(mapHabitRow({ id: "1", title: "x", cadence: "weekly", weekly_target: null, created_at: "z" })).toMatchObject({ weeklyTarget: 1 });
  });
});

describe("reminders", () => {
  const NOW = new Date("2026-12-24T12:00:00Z");
  const r = (id: string, remindAt: string, status: Reminder["status"] = "pending"): Reminder => ({ id, title: id, remindAt, status });

  it("splits due, upcoming and finished reminders", () => {
    const list = [r("later", "2026-12-24T15:00:00Z"), r("due2", "2026-12-24T11:00:00Z"), r("due1", "2026-12-23T09:00:00Z"), r("done", "2026-12-20T09:00:00Z", "done")];
    const { due, upcoming, finished } = partitionReminders(list, NOW);
    expect(due.map((x) => x.id)).toEqual(["due1", "due2"]);
    expect(upcoming.map((x) => x.id)).toEqual(["later"]);
    expect(finished.map((x) => x.id)).toEqual(["done"]);
    expect(isDue(r("edge", "2026-12-24T12:00:00Z"), NOW)).toBe(true);
    expect(isDue(r("x", "2026-12-24T11:00:00Z", "dismissed"), NOW)).toBe(false);
  });

  it("snoozes by minutes, hours and to 09:00 local time tomorrow (DST aware)", () => {
    expect(snoozeTarget("10m", NOW)).toBe("2026-12-24T12:10:00.000Z");
    expect(snoozeTarget("1h", NOW)).toBe("2026-12-24T13:00:00.000Z");
    expect(snoozeTarget("tomorrow", NOW)).toBe("2026-12-25T08:00:00.000Z"); // CET = UTC+1
    expect(snoozeTarget("tomorrow", new Date("2026-07-10T12:00:00Z"))).toBe("2026-07-11T07:00:00.000Z"); // CEST = UTC+2
    // 23:30 UTC on 24 Dec is already 25 Dec locally: "tomorrow" is 26 Dec.
    expect(snoozeTarget("tomorrow", new Date("2026-12-24T23:30:00Z"))).toBe("2026-12-26T08:00:00.000Z");
  });

  it("converts local wall-clock input to UTC and back", () => {
    expect(zonedLocalToIso("2026-12-24T09:30")).toBe("2026-12-24T08:30:00.000Z");
    expect(zonedLocalToIso("2026-07-01T09:30")).toBe("2026-07-01T07:30:00.000Z");
    expect(isoToZonedLocal("2026-12-24T08:30:00.000Z")).toBe("2026-12-24T09:30");
    expect(zonedLocalToIso("2026-02-30T09:30")).toBeNull();
    expect(zonedLocalToIso("garbage")).toBeNull();
  });

  it("shows pending reminders of the local day plus overdue ones", () => {
    const list = [r("old", "2026-12-23T10:00:00Z"), r("today", "2026-12-24T20:00:00Z"), r("tomorrow", "2026-12-25T20:00:00Z"), r("done", "2026-12-24T09:00:00Z", "done"), r("lateUtc", "2026-12-24T23:30:00Z")];
    expect(remindersForToday(list, "2026-12-24").map((x) => x.id)).toEqual(["old", "today"]); // 23:30Z is 00:30 on the 25th locally
  });

  it("validates and maps reminders", () => {
    expect(reminderInputSchema.parse({ title: " x ", remindAt: "2026-12-24T10:00:00+01:00" })).toEqual({ title: "x", remindAt: "2026-12-24T09:00:00.000Z" });
    expect(reminderInputSchema.safeParse({ title: "x", remindAt: "soon" }).success).toBe(false);
    expect(reminderInputSchema.safeParse({ title: "", remindAt: "2026-12-24T10:00:00Z" }).success).toBe(false);
    expect(reminderPatchSchema.safeParse({}).success).toBe(false);
    expect(reminderPatchSchema.safeParse({ status: "snoozed" }).success).toBe(false);
    expect(mapReminderRow({ id: "1", title: "t", remind_at: "2026-12-24T10:00:00+00:00", status: "weird" })).toMatchObject({ remindAt: "2026-12-24T10:00:00.000Z", status: "pending" });
  });
});

describe("weekly review", () => {
  const run = (id: string, localDate: string, distanceM: number, elapsedSec = 3000): Activity => ({
    id, title: id, sport: "running", startAt: `${localDate}T06:00:00Z`, localDate, elapsedSec, movingSec: elapsedSec, distanceM, avgHr: null, maxHr: null,
    elevationGainM: null, avgPowerW: null, sourceType: "running", trainingEffectAerobic: null, trainingEffectAnaerobic: null, trainingLoad: null, zoneSec: null, source: "garmin",
  });
  const habit: Habit = { id: "h", title: "Water", cadence: "daily", weeklyTarget: null, archived: false, createdAt: "2026-01-01T00:00:00Z" };
  const base = { weekStart: "2026-12-23", today: "2026-12-24", todos: [] as TodoItem[], goals: [], goalProgress: {}, activities: [] as Activity[], habits: [habit], checkins: [], events: [] };

  it("normalises to Monday and summarises tasks, training, habits and upcoming entries", () => {
    const review = buildWeeklyReview({
      ...base,
      todos: [
        todo("done-in", { status: "done", completedAt: "2026-12-22T10:00:00Z" }),
        todo("done-out", { status: "done", completedAt: "2026-12-30T10:00:00Z" }),
        todo("open-in", { dueDate: "2026-12-26" }),
        todo("open-out", { dueDate: "2027-01-05" }),
      ],
      activities: [run("a", "2026-12-22", 8000), run("b", "2026-12-22", 5000), run("c", "2026-12-14", 99000)],
      checkins: [{ habitId: "h", localDate: "2026-12-22" }, { habitId: "h", localDate: "2026-12-25" }],
      events: [
        { id: "e1", title: "later today", date: "2026-12-24", startTime: null, endTime: null, done: false, source: "todo", href: null },
        { id: "e2", title: "next week", date: "2027-01-02", startTime: "10:00", endTime: "11:00", done: false, source: "todo", href: null },
        { id: "e3", title: "too far", date: "2027-01-20", startTime: null, endTime: null, done: false, source: "race", href: null },
      ],
    });
    expect(review).toMatchObject({ weekStart: "2026-12-21", weekEnd: "2026-12-27", isCurrentWeek: true });
    expect(review.tasks.completed.map((t) => t.id)).toEqual(["done-in"]);
    expect(review.tasks.stillOpen.map((t) => t.id)).toEqual(["open-in"]);
    expect(review.training).toEqual({ count: 2, durationSec: 6000, runningDistanceM: 13000, activeDays: 1 });
    expect(review.habits[0]).toMatchObject({ count: 1, goal: 7, met: false }); // the future check-in (25th) is not counted
    expect(review.upcoming.map((e) => e.id)).toEqual(["e2"]); // from tomorrow (25th) to a week after the week's end; e1 is today
    expect(review.upcomingFrom).toBe("2026-12-25");
  });

  it("keeps unknown Sport data unknown and looks ahead from the week end for past weeks", () => {
    const review = buildWeeklyReview({ ...base, weekStart: "2026-12-07", activities: null });
    expect(review.training).toBeNull();
    expect(review.isCurrentWeek).toBe(false);
    expect(review.upcomingFrom).toBe("2026-12-14");
    expect(review.upcomingTo).toBe("2026-12-20");
  });

  it("limits goals to the week and skips archived ones", () => {
    const g = (id: string, start: string, end: string, status: "active" | "archived" = "active") => ({
      id, title: id, parentId: null, period: "month" as const, periodStart: start, periodEnd: end, target: null, unit: null, metricKey: null, manualProgress: null, status,
    });
    const review = buildWeeklyReview({ ...base, goals: [g("in", "2026-12-01", "2026-12-31"), g("out", "2026-11-01", "2026-11-30"), g("arch", "2026-12-01", "2026-12-31", "archived")] });
    expect(review.goals.map((x) => x.goal.id)).toEqual(["in"]);
  });

  it("only accepts a Monday for weekly notes and allows clearing", () => {
    expect(weeklyNoteSchema.safeParse({ weekStart: "2026-12-21", body: "ok" }).success).toBe(true);
    expect(weeklyNoteSchema.safeParse({ weekStart: "2026-12-22", body: "ok" }).success).toBe(false);
    expect(weeklyNoteSchema.parse({ weekStart: "2026-12-21", body: "   " }).body).toBe("");
    expect(weeklyNoteSchema.safeParse({ weekStart: "2026-12-21", body: "x".repeat(4001) }).success).toBe(false);
  });
});

describe("place rating", () => {
  it("accepts 1-5 or null and rejects anything else", () => {
    const base = { kind: "restaurant", name: "x" };
    expect(placeInputSchema.parse({ ...base, rating: 4 }).rating).toBe(4);
    expect(placeInputSchema.parse(base).rating).toBeNull();
    expect(placeInputSchema.safeParse({ ...base, rating: 0 }).success).toBe(false);
    expect(placeInputSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
    expect(placeInputSchema.safeParse({ ...base, rating: 3.5 }).success).toBe(false);
    expect(placePatchSchema.parse({ rating: null }).rating).toBeNull();
  });
});
