import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { buildDemoGoals } from "@/features/goals/demo-data";
import {
  buildGoalTree,
  formatGoalNumber,
  goalProgress,
  isAchieved,
  periodRange,
  wouldCreateCycle,
} from "@/features/goals/goals";
import { mapGoalRow } from "@/features/goals/read-goals";
import { goalInputSchema, goalPatchSchema } from "@/features/goals/schemas";
import type { Goal } from "@/features/goals/types";
import { todoInputSchema, todoPatchSchema } from "@/features/planner/schemas";
import type { TodoItem } from "@/features/planner/types";
import type { Activity } from "@/features/sport/types";

const goal = (id: string, extra: Partial<Goal> = {}): Goal => ({
  id, title: id, parentId: null, period: "month", periodStart: "2026-12-01", periodEnd: "2026-12-31",
  target: null, unit: null, metricKey: null, manualProgress: null, status: "active", ...extra,
});
const run = (id: string, localDate: string, distanceM: number | null, extra: Partial<Activity> = {}): Activity => ({
  id, title: id, sport: "running", startAt: `${localDate}T06:00:00Z`, localDate, elapsedSec: 3000, movingSec: 3000, distanceM,
  avgHr: null, maxHr: null, elevationGainM: null, avgPowerW: null, sourceType: "running", trainingEffectAerobic: null,
  trainingEffectAnaerobic: null, trainingLoad: null, zoneSec: null, source: "garmin", ...extra,
});
const todo = (id: string, extra: Partial<TodoItem> = {}): TodoItem => ({
  id, title: id, description: null, people: [], category: null, place: null, dueDate: null, dueTime: null, priority: "normal",
  goalId: null, recurrence: "none", durationMin: null, status: "todo", completedAt: null, createdAt: "2026-12-01T00:00:00Z", ...extra,
});

describe("periodRange", () => {
  it("computes day, Monday-first week, month, quarter and year", () => {
    expect(periodRange("day", "2026-12-24")).toEqual({ start: "2026-12-24", end: "2026-12-24" });
    expect(periodRange("week", "2026-12-24")).toEqual({ start: "2026-12-21", end: "2026-12-27" });
    expect(periodRange("month", "2026-02-10")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(periodRange("month", "2028-02-10")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
    expect(periodRange("quarter", "2026-11-05")).toEqual({ start: "2026-10-01", end: "2026-12-31" });
    expect(periodRange("quarter", "2026-03-31")).toEqual({ start: "2026-01-01", end: "2026-03-31" });
    expect(periodRange("year", "2026-06-15")).toEqual({ start: "2026-01-01", end: "2026-12-31" });
  });
});

describe("goalProgress", () => {
  const ctx = { activities: [run("a", "2026-12-02", 10_000), run("b", "2026-12-20", 5_500), run("c", "2026-11-30", 99_000), run("d", "2026-12-10", null)], todos: [] as TodoItem[] };

  it("sums running distance in the period only; missing distance counts as nothing", () => {
    const g = goal("g", { target: 20_000, metricKey: "sport.running.distance_m" });
    expect(goalProgress(g, ctx)).toEqual({ actual: 15_500, ratio: 0.775, reason: null });
  });

  it("ignores non-running activities for distance and counts all for duration", () => {
    const mixed = { ...ctx, activities: [...ctx.activities, run("ride", "2026-12-05", 30_000, { sport: "cycling", sourceType: "cycling", elapsedSec: 6000 })] };
    expect(goalProgress(goal("g", { target: 20_000, metricKey: "sport.running.distance_m" }), mixed).actual).toBe(15_500);
    expect(goalProgress(goal("g", { target: 36_000, metricKey: "sport.training.duration_sec" }), mixed).actual).toBe(3 * 3000 + 6000);
  });

  it("does not cap the displayed ratio above 100%", () => {
    const g = goal("g", { target: 10_000, metricKey: "sport.running.distance_m" });
    const p = goalProgress(g, ctx);
    expect(p.ratio).toBeCloseTo(1.55);
    expect(isAchieved(g, p)).toBe(true);
  });

  it("treats missing Sport data as unknown, not zero", () => {
    const g = goal("g", { target: 20_000, metricKey: "sport.running.distance_m" });
    expect(goalProgress(g, { activities: null, todos: [] })).toEqual({ actual: null, ratio: null, reason: "sportUnavailable" });
    expect(goalProgress(g, { activities: [], todos: [] })).toEqual({ actual: null, ratio: null, reason: "noSportData" });
    // Data exists in the window but none in the period: a real zero.
    expect(goalProgress(g, { activities: [run("old", "2026-01-05", 1000)], todos: [] })).toMatchObject({ actual: 0, ratio: 0 });
  });

  it("counts completed tasks by local completion date", () => {
    const g = goal("g", { target: 2, metricKey: "planner.tasks.completed" });
    const todos = [
      todo("in", { status: "done", completedAt: "2026-12-10T10:00:00Z" }),
      todo("edge", { status: "done", completedAt: "2026-12-31T23:30:00Z" }), // 2027-01-01 in Warsaw
      todo("out", { status: "done", completedAt: "2026-11-10T10:00:00Z" }),
      todo("open"),
    ];
    expect(goalProgress(g, { activities: null, todos })).toMatchObject({ actual: 1, ratio: 0.5 });
  });

  it("uses manual progress, leaves it unknown when unset, and treats checkbox goals by status", () => {
    expect(goalProgress(goal("m", { target: 2, unit: "books" }), ctx)).toEqual({ actual: null, ratio: null, reason: "notSet" });
    expect(goalProgress(goal("m", { target: 2, unit: "books", manualProgress: 1 }), ctx)).toMatchObject({ actual: 1, ratio: 0.5 });
    expect(goalProgress(goal("c", { status: "done" }), ctx)).toMatchObject({ actual: 1, ratio: 1 });
    expect(goalProgress(goal("c"), ctx)).toMatchObject({ actual: 0, ratio: 0 });
  });

  it("formats display numbers in display units", () => {
    expect(formatGoalNumber(15_500, 1000, "en")).toBe("15.5");
    expect(formatGoalNumber(5400, 3600, "pl")).toBe("1,5");
  });
});

describe("hierarchy", () => {
  const goals = [goal("root"), goal("child", { parentId: "root" }), goal("grand", { parentId: "child" }), goal("orphan", { parentId: "missing" })];

  it("builds a tree and promotes goals with a missing parent to roots", () => {
    const tree = buildGoalTree(goals);
    expect(tree.map((n) => n.goal.id).sort()).toEqual(["orphan", "root"]);
    const root = tree.find((n) => n.goal.id === "root")!;
    expect(root.children[0]!.goal.id).toBe("child");
    expect(root.children[0]!.children[0]).toMatchObject({ depth: 2 });
  });

  it("detects self-parents and cycles", () => {
    expect(wouldCreateCycle(goals, "root", "root")).toBe(true);
    expect(wouldCreateCycle(goals, "root", "grand")).toBe(true);
    expect(wouldCreateCycle(goals, "grand", "root")).toBe(false);
    expect(wouldCreateCycle(goals, "root", null)).toBe(false);
  });

  it("does not loop forever on corrupt cyclic data", () => {
    const bad = [goal("x", { parentId: "y" }), goal("y", { parentId: "x" })];
    expect(buildGoalTree(bad)).toBeDefined();
    expect(wouldCreateCycle(bad, "z", "x")).toBe(false);
  });
});

describe("schemas and mapping", () => {
  it("validates goal input and keeps metric goals tied to a target", () => {
    expect(goalInputSchema.safeParse({ title: " Bieganie ", period: "month", date: "2026-12-24" }).success).toBe(true);
    expect(goalInputSchema.safeParse({ title: "x", period: "month", date: "2026-12-24", metricKey: "sport.running.distance_m" }).success).toBe(false);
    expect(goalInputSchema.safeParse({ title: "x", period: "month", date: "2026-12-24", metricKey: "finance.selected_savings_balance_pln", target: 5 }).success).toBe(false);
    expect(goalInputSchema.safeParse({ title: "x", period: "month", date: "2026-12-24", target: 0 }).success).toBe(false);
    expect(goalInputSchema.safeParse({ title: "", period: "month", date: "2026-12-24" }).success).toBe(false);
    expect(goalInputSchema.safeParse({ title: "x", period: "month", date: "2026-02-31" }).success).toBe(false);
  });

  it("requires period and date together in patches and rejects empty ones", () => {
    expect(goalPatchSchema.safeParse({ period: "week" }).success).toBe(false);
    expect(goalPatchSchema.safeParse({ period: "week", date: "2026-12-24" }).success).toBe(true);
    expect(goalPatchSchema.safeParse({}).success).toBe(false);
    expect(goalPatchSchema.parse({ manualProgress: 3 }).manualProgress).toBe(3);
    expect(goalPatchSchema.parse({ parentId: null }).parentId).toBeNull();
  });

  it("maps rows safely", () => {
    const g = mapGoalRow({ id: "1", title: "T", period: "weird", period_start: "2026-12-01", period_end: "2026-12-31", target: "5", metric_key: "nope", status: "weird" });
    expect(g).toMatchObject({ period: "month", target: 5, metricKey: null, status: "active", manualProgress: null });
  });

  it("links to-dos to goals", () => {
    expect(todoInputSchema.parse({ title: "x" }).goalId).toBeNull();
    const id = "11111111-1111-4111-8111-111111111111";
    expect(todoInputSchema.parse({ title: "x", goalId: id }).goalId).toBe(id);
    expect(todoPatchSchema.parse({ goalId: null }).goalId).toBeNull();
    expect(todoInputSchema.safeParse({ title: "x", goalId: "nope" }).success).toBe(false);
  });

  it("demo goals are consistent (parents exist, periods contain today)", () => {
    const goals = buildDemoGoals("2026-12-24");
    const ids = new Set(goals.map((g) => g.id));
    for (const g of goals) {
      if (g.parentId) expect(ids.has(g.parentId)).toBe(true);
      expect(g.periodStart <= "2026-12-24" && "2026-12-24" <= g.periodEnd).toBe(true);
    }
  });
});
