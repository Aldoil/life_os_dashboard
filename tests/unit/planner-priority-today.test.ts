import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { todoEvents } from "@/features/planner/calendar";
import { mapTodoRow } from "@/features/planner/read-todos";
import { todoInputSchema, todoPatchSchema } from "@/features/planner/schemas";
import { activityEvents, raceEvents } from "@/features/planner/sport-events";
import { agendaFor, daysUntil, dueTodayOrOverdue, topPriorities } from "@/features/planner/today";
import { countByStatus, filterTodos, isOverdue, sortTodos } from "@/features/planner/todos";
import type { TodoFilters, TodoItem } from "@/features/planner/types";
import type { Activity, Race } from "@/features/sport/types";

const TODAY = "2026-12-23";
const todo = (id: string, extra: Partial<TodoItem> = {}): TodoItem => ({
  id, title: id, description: null, people: [], category: null, place: null, dueDate: null, dueTime: null,
  priority: "normal", goalId: null, recurrence: "none", durationMin: null, status: "todo", completedAt: null, createdAt: "2026-12-01T00:00:00Z", ...extra,
});
const filters = (extra: Partial<TodoFilters> = {}): TodoFilters => ({
  status: "all", category: null, person: null, place: null, from: null, to: null, ...extra,
});

describe("to-do priority and in-progress status", () => {
  it("validates priority and defaults it to normal", () => {
    expect(todoInputSchema.parse({ title: "x" }).priority).toBe("normal");
    expect(todoInputSchema.parse({ title: "x", priority: "high" }).priority).toBe("high");
    expect(todoInputSchema.safeParse({ title: "x", priority: "urgent" }).success).toBe(false);
    expect(todoPatchSchema.parse({ status: "in_progress" }).status).toBe("in_progress");
    expect(todoPatchSchema.parse({ priority: "low" }).priority).toBe("low");
    expect(todoPatchSchema.safeParse({ priority: "urgent" }).success).toBe(false);
  });

  it("maps rows and falls back to safe values for unknown ones", () => {
    const base = { id: "1", created_at: "2026-12-01T00:00:00Z" };
    expect(mapTodoRow({ ...base, priority: "high", status: "in_progress" })).toMatchObject({ priority: "high", status: "in_progress" });
    expect(mapTodoRow({ ...base, priority: "weird", status: "weird" })).toMatchObject({ priority: "normal", status: "todo" });
  });

  it("treats in-progress as open and counts it separately", () => {
    const items = [todo("a"), todo("b", { status: "in_progress" }), todo("c", { status: "done", completedAt: "2026-12-02T00:00:00Z" })];
    expect(countByStatus(items)).toEqual({ open: 2, inProgress: 1, done: 1, all: 3 });
    expect(filterTodos(items, filters({ status: "open" })).map((i) => i.id)).toEqual(["a", "b"]);
    expect(filterTodos(items, filters({ status: "in_progress" })).map((i) => i.id)).toEqual(["b"]);
    expect(isOverdue(todo("o", { status: "in_progress", dueDate: "2026-12-01" }), TODAY)).toBe(true);
  });

  it("filters by priority", () => {
    const items = [todo("a", { priority: "high" }), todo("b"), todo("c", { priority: "low" })];
    expect(filterTodos(items, filters({ priority: "high" })).map((i) => i.id)).toEqual(["a"]);
  });

  it("sorts by deadline (priority breaks ties) or by priority", () => {
    const items = [
      todo("low-early", { dueDate: "2026-12-24", priority: "low" }),
      todo("high-late", { dueDate: "2026-12-30", priority: "high" }),
      todo("high-early", { dueDate: "2026-12-24", priority: "high" }),
      todo("undated-high", { priority: "high" }),
      todo("done", { status: "done", completedAt: "2026-12-02T00:00:00Z", priority: "high" }),
    ];
    expect(sortTodos(items, "due").map((i) => i.id)).toEqual(["high-early", "low-early", "high-late", "undated-high", "done"]);
    expect(sortTodos(items, "priority").map((i) => i.id)).toEqual(["high-early", "high-late", "undated-high", "low-early", "done"]);
  });
});

describe("Today view logic", () => {
  const items = [
    todo("overdue-normal", { dueDate: "2026-12-20" }),
    todo("today-high", { dueDate: TODAY, dueTime: "10:00", priority: "high" }),
    todo("today-prog", { dueDate: TODAY, status: "in_progress" }),
    todo("today-low", { dueDate: TODAY, priority: "low" }),
    todo("tomorrow-high", { dueDate: "2026-12-24", priority: "high" }),
    todo("undated-high", { priority: "high" }),
    todo("done-today", { dueDate: TODAY, status: "done", completedAt: "2026-12-23T08:00:00Z" }),
  ];

  it("lists only open items due today or earlier", () => {
    expect(dueTodayOrOverdue(items, TODAY).map((i) => i.id)).toEqual(["overdue-normal", "today-high", "today-prog", "today-low"]);
  });

  it("picks the top 3 by priority, then in-progress, then deadline", () => {
    expect(topPriorities(items, TODAY).map((i) => i.id)).toEqual(["today-high", "today-prog", "overdue-normal"]);
    expect(topPriorities(items, TODAY, 1)).toHaveLength(1);
    expect(topPriorities([], TODAY)).toEqual([]);
  });

  it("builds today's agenda from every source, all-day first", () => {
    const race: Race = { id: "r1", title: "Półmaraton", sport: "running", raceDate: TODAY, location: null, distanceM: null, targetTimeSec: null, legs: null };
    const events = [...todoEvents(items), ...raceEvents([race], "/pl/sport", false)];
    const agenda = agendaFor(events, TODAY);
    expect(agenda[0]!.startTime).toBeNull();
    expect(agenda.some((e) => e.source === "race")).toBe(true);
    expect(agenda.find((e) => e.id === "today-high")!.startTime).toBe("10:00");
  });

  it("counts calendar days until a date", () => {
    expect(daysUntil("2026-12-23", TODAY)).toBe(0);
    expect(daysUntil("2026-12-30", TODAY)).toBe(7);
    expect(daysUntil("2026-12-20", TODAY)).toBe(-3);
  });
});

describe("Sport entries in the calendar", () => {
  const activity: Activity = {
    id: "a1", title: "Poranny bieg", sport: "running", startAt: "2026-12-22T06:30:00Z", localDate: "2026-12-22",
    elapsedSec: 3000, movingSec: 2900, distanceM: 8000, avgHr: null, maxHr: null, elevationGainM: null, avgPowerW: null,
    sourceType: "running", trainingEffectAerobic: null, trainingEffectAnaerobic: null, trainingLoad: null, zoneSec: null, source: "garmin",
  };

  it("maps activities to read-only timed entries in local time with a detail link", () => {
    const [e] = activityEvents([activity], "/pl/sport", false);
    expect(e).toMatchObject({ source: "activity", date: "2026-12-22", startTime: "07:30", endTime: "08:20", done: false });
    expect(e!.href).toBe("/pl/sport?view=activities&activity=a1");
    expect(e!.title).toContain("Poranny bieg");
  });

  it("keeps a minimum block for very short or unknown durations and the demo flag in links", () => {
    const [short] = activityEvents([{ ...activity, elapsedSec: 60 }], "/pl/sport", true);
    expect(short!.endTime).toBe("07:55");
    const [unknown] = activityEvents([{ ...activity, elapsedSec: null }], "/pl/sport", true);
    expect(unknown!.endTime).toBe("08:30");
    expect(unknown!.href).toContain("demo=1");
  });

  it("maps races to read-only all-day entries linking to the races view", () => {
    const race: Race = { id: "r1", title: "Maraton", sport: "running", raceDate: "2027-04-18", location: null, distanceM: 42195, targetTimeSec: null, legs: null };
    const [e] = raceEvents([race], "/en/sport", false);
    expect(e).toMatchObject({ source: "race", date: "2027-04-18", startTime: null, endTime: null, href: "/en/sport?view=races" });
  });
});
