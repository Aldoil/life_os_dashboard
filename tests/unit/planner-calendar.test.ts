import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { eventsOnDay, layoutDay, minutesToTime, todoEvents, weekDates, type CalendarEvent } from "@/features/planner/calendar";
import { mapTodoRow } from "@/features/planner/read-todos";
import { todoInputSchema, todoPatchSchema } from "@/features/planner/schemas";
import { sortTodos } from "@/features/planner/todos";
import type { TodoItem } from "@/features/planner/types";

const todo = (id: string, extra: Partial<TodoItem> = {}): TodoItem => ({
  id,
  title: id,
  description: null,
  people: [],
  category: null,
  place: null,
  dueDate: null,
  dueTime: null,
  priority: "normal",
  goalId: null,
  recurrence: "none",
  durationMin: null,
  status: "todo",
  completedAt: null,
  createdAt: "2026-12-01T10:00:00Z",
  ...extra,
});

describe("to-do time", () => {
  it("validates HH:MM and requires a date", () => {
    expect(todoInputSchema.parse({ title: "a", dueDate: "2026-12-24", dueTime: "09:30" }).dueTime).toBe("09:30");
    expect(todoInputSchema.safeParse({ title: "a", dueTime: "09:30" }).success).toBe(false);
    expect(todoInputSchema.safeParse({ title: "a", dueDate: "2026-12-24", dueTime: "24:00" }).success).toBe(false);
    expect(todoInputSchema.safeParse({ title: "a", dueDate: "2026-12-24", dueTime: "9:30" }).success).toBe(false);
    expect(todoPatchSchema.parse({ dueTime: null }).dueTime).toBeNull();
    expect(todoPatchSchema.parse({ title: "x" }).dueTime).toBeUndefined();
  });

  it("maps Postgres time (HH:MM:SS) to HH:MM", () => {
    const row = { id: "1", title: "a", people: [], due_date: "2026-12-24", due_time: "09:30:00", status: "todo", created_at: "2026-12-01T10:00:00Z" };
    expect(mapTodoRow(row).dueTime).toBe("09:30");
    expect(mapTodoRow({ ...row, due_time: null }).dueTime).toBeNull();
  });

  it("sorts timed items after untimed ones on the same day, by time", () => {
    const items = [
      todo("late", { dueDate: "2026-12-24", dueTime: "18:00" }),
      todo("early", { dueDate: "2026-12-24", dueTime: "08:00" }),
      todo("allday", { dueDate: "2026-12-24" }),
    ];
    expect(sortTodos(items).map((i) => i.id)).toEqual(["allday", "early", "late"]);
  });
});

describe("calendar projection", () => {
  it("shows only dated to-dos; times get a one-hour slot, others are all-day", () => {
    const events = todoEvents([
      todo("undated"),
      todo("timed", { dueDate: "2026-12-24", dueTime: "09:30" }),
      todo("allday", { dueDate: "2026-12-24" }),
      todo("done", { dueDate: "2026-12-25", status: "done" }),
      todo("night", { dueDate: "2026-12-25", dueTime: "23:30" }),
    ]);
    expect(events.map((e) => e.id)).toEqual(["timed", "allday", "done", "night"]);
    expect(events[0]).toMatchObject({ startTime: "09:30", endTime: "10:30", done: false });
    expect(events[1]).toMatchObject({ startTime: null, endTime: null });
    expect(events[2]?.done).toBe(true);
    expect(events[3]?.endTime).toBe("23:59");
    expect(minutesToTime(-5)).toBe("00:00");
  });

  it("orders a day: all-day first, then by time", () => {
    const events = todoEvents([
      todo("b", { dueDate: "2026-12-24", dueTime: "12:00" }),
      todo("a", { dueDate: "2026-12-24", dueTime: "08:00" }),
      todo("z", { dueDate: "2026-12-24" }),
      todo("other", { dueDate: "2026-12-26" }),
    ]);
    expect(eventsOnDay(events, "2026-12-24").map((e) => e.id)).toEqual(["z", "a", "b"]);
  });

  it("returns Monday-first weeks", () => {
    expect(weekDates("2026-12-23")).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
  });

  it("lays out events in the grid and splits overlaps into lanes", () => {
    const ev = (id: string, s: string, e: string): CalendarEvent => ({ id, title: id, date: "2026-12-24", startTime: s, endTime: e, done: false, source: "todo", href: null });
    const [a, b, c] = layoutDay([ev("a", "08:00", "09:00"), ev("b", "08:30", "09:30"), ev("c", "10:00", "11:00")], 6, 24);
    expect(a).toMatchObject({ lane: 0, lanes: 2 });
    expect(a!.topPct).toBeCloseTo(((2 * 60) / (18 * 60)) * 100);
    expect(a!.heightPct).toBeCloseTo((60 / (18 * 60)) * 100);
    expect(b).toMatchObject({ lane: 1, lanes: 2 });
    expect(c).toMatchObject({ lane: 0 });
    expect(layoutDay([{ ...ev("x", "x", "x"), startTime: null, endTime: null }], 6, 24)).toEqual([]);
  });
});
