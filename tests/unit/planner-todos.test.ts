import { describe, expect, it, vi } from "vitest";
import {
  activePreset,
  countByStatus,
  datePresetRange,
  distinctCategories,
  distinctPeople,
  distinctPlaces,
  filterTodos,
  isOverdue,
  normalizePeople,
  sortTodos,
  todoLabel,
} from "@/features/planner/todos";
import { todoInputSchema, todoPatchSchema } from "@/features/planner/schemas";
import { mapTodoRow } from "@/features/planner/read-todos";
import { buildDemoTodos } from "@/features/planner/demo-data";
import type { TodoItem } from "@/features/planner/types";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const item = (id: string, extra: Partial<TodoItem> = {}): TodoItem => ({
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
  createdAt: "2026-12-10T10:00:00Z",
  ...extra,
});

describe("normalizePeople", () => {
  it("trims, collapses spaces and removes case-insensitive duplicates", () => {
    expect(normalizePeople([" Anna ", "anna", "Jan  Kowalski", "", "  "])).toEqual(["Anna", "Jan Kowalski"]);
  });
  it("caps the list", () => {
    expect(normalizePeople(Array.from({ length: 20 }, (_, i) => `p${i}`))).toHaveLength(10);
  });
});

describe("todoLabel", () => {
  it("falls back from title to place to the first description line", () => {
    expect(todoLabel({ title: "T", place: "P", description: "D" })).toBe("T");
    expect(todoLabel({ title: null, place: "P", description: "D" })).toBe("P");
    expect(todoLabel({ title: null, place: null, description: "line1\nline2" })).toBe("line1");
  });
});

describe("sortTodos / isOverdue", () => {
  it("orders dated open items by date, then undated, then done", () => {
    const sorted = sortTodos([
      item("done-old", { status: "done", completedAt: "2026-12-01T10:00:00Z" }),
      item("undated"),
      item("later", { dueDate: "2026-12-30" }),
      item("done-new", { status: "done", completedAt: "2026-12-20T10:00:00Z" }),
      item("soon", { dueDate: "2026-12-24" }),
    ]).map((i) => i.id);
    expect(sorted).toEqual(["soon", "later", "undated", "done-new", "done-old"]);
  });
  it("flags only open items with a past date as overdue", () => {
    expect(isOverdue(item("a", { dueDate: "2026-12-01" }), "2026-12-23")).toBe(true);
    expect(isOverdue(item("a", { dueDate: "2026-12-23" }), "2026-12-23")).toBe(false);
    expect(isOverdue(item("a", { dueDate: null }), "2026-12-23")).toBe(false);
    expect(isOverdue(item("a", { dueDate: "2026-12-01", status: "done", completedAt: "x" }), "2026-12-23")).toBe(false);
  });
});

describe("filtering", () => {
  const items = [
    item("a", { category: "Sport", people: ["Anna"] }),
    item("b", { category: "sport", people: ["Marek", "Anna"], status: "done", completedAt: "x" }),
    item("c", { category: "Podróże", people: ["marek"] }),
    item("d"),
  ];
  const all = { status: "all", category: null, person: null, place: null, from: null, to: null } as const;
  it("filters by status", () => {
    expect(filterTodos(items, { ...all, status: "open" }).map((i) => i.id)).toEqual(["a", "c", "d"]);
    expect(filterTodos(items, { ...all, status: "done" }).map((i) => i.id)).toEqual(["b"]);
  });
  it("filters by category and person case-insensitively, and combines them", () => {
    expect(filterTodos(items, { ...all, category: "SPORT" }).map((i) => i.id)).toEqual(["a", "b"]);
    expect(filterTodos(items, { ...all, person: "marek" }).map((i) => i.id)).toEqual(["b", "c"]);
    expect(filterTodos(items, { ...all, category: "sport", person: "Marek" }).map((i) => i.id)).toEqual(["b"]);
  });
  it("filters by place case-insensitively and lists distinct places", () => {
    const placed = [
      item("p1", { place: "Zakopane" }),
      item("p2", { place: "zakopane", people: ["Anna"] }),
      item("p3", { place: "Poznań" }),
      item("p4"),
    ];
    expect(filterTodos(placed, { ...all, place: "ZAKOPANE" }).map((i) => i.id)).toEqual(["p1", "p2"]);
    expect(filterTodos(placed, { ...all, place: "Zakopane", person: "anna" }).map((i) => i.id)).toEqual(["p2"]);
    expect(distinctPlaces(placed)).toEqual(["Poznań", "Zakopane"]);
  });
  it("lists distinct sorted categories and people and counts statuses", () => {
    expect(distinctCategories(items)).toEqual(["Podróże", "Sport"]);
    expect(distinctPeople(items)).toEqual(["Anna", "Marek"]);
    expect(countByStatus(items)).toEqual({ open: 3, inProgress: 0, done: 1, all: 4 });
  });
});

describe("todoInputSchema", () => {
  it("accepts a minimal item and turns empty optional fields into null", () => {
    const parsed = todoInputSchema.parse({ title: "  Kino ", description: "", category: " ", people: [" Anna ", "anna"] });
    expect(parsed).toEqual({ title: "Kino", description: null, people: ["Anna"], category: null, place: null, dueDate: null, dueTime: null, priority: "normal", goalId: null, recurrence: "none", durationMin: null });
  });
  it("accepts an item with only a place or only a description", () => {
    expect(todoInputSchema.safeParse({ place: "Kawiarnia" }).success).toBe(true);
    expect(todoInputSchema.safeParse({ description: "coś" }).success).toBe(true);
  });
  it("rejects an item with nothing to show and invalid dates/lengths", () => {
    expect(todoInputSchema.safeParse({}).success).toBe(false);
    expect(todoInputSchema.safeParse({ category: "x", dueDate: "2026-12-24" }).success).toBe(false);
    expect(todoInputSchema.safeParse({ title: "x", dueDate: "2026-02-31" }).success).toBe(false);
    expect(todoInputSchema.safeParse({ title: "x".repeat(161) }).success).toBe(false);
  });
});

describe("todoPatchSchema", () => {
  it("keeps untouched fields undefined and clears with null or empty", () => {
    const parsed = todoPatchSchema.parse({ category: "", dueDate: null });
    expect(parsed.category).toBeNull();
    expect(parsed.dueDate).toBeNull();
    expect(parsed.title).toBeUndefined();
    expect(parsed.place).toBeUndefined();
  });
  it("accepts a status toggle and rejects an empty or invalid patch", () => {
    expect(todoPatchSchema.safeParse({ status: "done" }).success).toBe(true);
    expect(todoPatchSchema.safeParse({}).success).toBe(false);
    expect(todoPatchSchema.safeParse({ status: "archived" }).success).toBe(false);
  });
});

describe("mapTodoRow / demo", () => {
  it("maps a database row with nulls kept as null", () => {
    const mapped = mapTodoRow({
      id: "1", title: "A", description: null, people: ["Anna", "anna"], category: null,
      place: null, due_date: "2026-12-24", status: "done", completed_at: "2026-12-23T10:00:00Z",
      created_at: "2026-12-20T10:00:00Z",
    });
    expect(mapped).toMatchObject({ people: ["Anna"], dueDate: "2026-12-24", status: "done", description: null });
  });
  it("demo items are labeled and valid", () => {
    const demo = buildDemoTodos("2026-12-23");
    expect(demo.every((d) => todoLabel(d).length > 0)).toBe(true);
    expect(demo.some((d) => d.status === "done")).toBe(true);
    expect(demo.some((d) => d.dueDate == null)).toBe(true);
  });
});

describe("date filters", () => {
  // 2026-12-23 is a Wednesday.
  const today = "2026-12-23";
  it("builds quick ranges with Monday-first weeks", () => {
    expect(datePresetRange("today", today)).toEqual({ from: "2026-12-23", to: "2026-12-23" });
    expect(datePresetRange("tomorrow", today)).toEqual({ from: "2026-12-24", to: "2026-12-24" });
    expect(datePresetRange("thisWeek", today)).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(datePresetRange("nextWeek", today)).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    // On a Sunday "this week" still ends that day and next week starts the next day.
    expect(datePresetRange("thisMonth", today)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(datePresetRange("thisMonth", "2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(datePresetRange("thisMonth", "2028-02-10").to).toBe("2028-02-29");
    expect(datePresetRange("thisWeek", "2026-12-27")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(datePresetRange("nextWeek", "2026-12-27").from).toBe("2026-12-28");
  });
  it("filters by an inclusive range and hides undated items", () => {
    const items = [
      item("before", { dueDate: "2026-12-20" }),
      item("start", { dueDate: "2026-12-24" }),
      item("end", { dueDate: "2026-12-27" }),
      item("after", { dueDate: "2026-12-28" }),
      item("undated"),
    ];
    const base = { status: "all", category: null, person: null, place: null } as const;
    expect(filterTodos(items, { ...base, from: "2026-12-24", to: "2026-12-27" }).map((i) => i.id)).toEqual(["start", "end"]);
    expect(filterTodos(items, { ...base, from: "2026-12-27", to: null }).map((i) => i.id)).toEqual(["end", "after"]);
    expect(filterTodos(items, { ...base, from: null, to: "2026-12-24" }).map((i) => i.id)).toEqual(["before", "start"]);
    expect(filterTodos(items, { ...base, from: null, to: null })).toHaveLength(5);
  });
  it("recognises the active preset only for an exact match", () => {
    const presets = ["today", "tomorrow", "thisWeek", "nextWeek"] as const;
    expect(activePreset({ from: "2026-12-24", to: "2026-12-24" }, [...presets], today)).toBe("tomorrow");
    expect(activePreset({ from: "2026-12-24", to: "2026-12-25" }, [...presets], today)).toBeNull();
    expect(activePreset({ from: null, to: null }, [...presets], today)).toBeNull();
  });
});
