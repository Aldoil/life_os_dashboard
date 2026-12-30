import { toZoned } from "@/lib/dates";
import { addDays, shiftMonth, weekStartOf } from "@/features/sport/calculations";
import { activityKind } from "@/features/sport/calculations";
import type { Activity } from "@/features/sport/types";
import type { TodoItem } from "@/features/planner/types";
import { GOAL_METRICS, type Goal, type GoalPeriod, type GoalProgress } from "./types";

/** Inclusive [start, end] local dates of the period containing `date` (weeks start Monday). */
export function periodRange(period: GoalPeriod, date: string): { start: string; end: string } {
  if (period === "day") return { start: date, end: date };
  if (period === "week") {
    const start = weekStartOf(date);
    return { start, end: addDays(start, 6) };
  }
  const year = date.slice(0, 4);
  const month = Number(date.slice(5, 7));
  if (period === "year") return { start: `${year}-01-01`, end: `${year}-12-31` };
  const first = period === "month" ? month : Math.floor((month - 1) / 3) * 3 + 1;
  const startMonth = `${year}-${String(first).padStart(2, "0")}`;
  const span = period === "month" ? 1 : 3;
  return { start: `${startMonth}-01`, end: addDays(`${shiftMonth(startMonth, span)}-01`, -1) };
}

export function isCheckbox(goal: Pick<Goal, "target">): boolean {
  return goal.target == null;
}

export function isCurrent(goal: Pick<Goal, "periodStart" | "periodEnd">, today: string): boolean {
  return goal.periodStart <= today && today <= goal.periodEnd;
}

function localDateOf(iso: string): string {
  const z = toZoned(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`;
}

export type ProgressContext = {
  /** null = the Sport read failed. */
  activities: readonly Activity[] | null;
  todos: readonly TodoItem[];
};

/**
 * Computed progress. Unknown is not zero: missing Sport data, an unset manual
 * value or a failed read yields `actual: null` with a reason. Sport sums count
 * as real (possibly 0) only when the read window holds at least one activity.
 */
export function goalProgress(goal: Goal, ctx: ProgressContext): GoalProgress {
  if (goal.target == null) {
    const done = goal.status === "done";
    return { actual: done ? 1 : 0, ratio: done ? 1 : 0, reason: null };
  }
  const known = (actual: number): GoalProgress => ({ actual, ratio: actual / goal.target!, reason: null });
  const unknown = (reason: NonNullable<GoalProgress["reason"]>): GoalProgress => ({ actual: null, ratio: null, reason });
  const inRange = (date: string) => date >= goal.periodStart && date <= goal.periodEnd;

  switch (goal.metricKey) {
    case "sport.running.distance_m":
    case "sport.training.duration_sec": {
      if (ctx.activities === null) return unknown("sportUnavailable");
      if (ctx.activities.length === 0) return unknown("noSportData");
      const inPeriod = ctx.activities.filter((a) => inRange(a.localDate));
      if (goal.metricKey === "sport.running.distance_m") {
        return known(inPeriod.filter((a) => activityKind(a) === "running").reduce((s, a) => s + (a.distanceM ?? 0), 0));
      }
      return known(inPeriod.reduce((s, a) => s + (a.elapsedSec ?? 0), 0));
    }
    case "planner.tasks.completed":
      return known(ctx.todos.filter((t) => t.status === "done" && t.completedAt != null && inRange(localDateOf(t.completedAt))).length);
    default:
      return goal.manualProgress == null ? unknown("notSet") : known(goal.manualProgress);
  }
}

/** Display value/unit for a base-unit number of a goal. */
export function displayUnit(goal: Pick<Goal, "metricKey" | "unit">): { factor: number; unit: string } {
  if (goal.metricKey) return { factor: GOAL_METRICS[goal.metricKey].factor, unit: GOAL_METRICS[goal.metricKey].unit };
  return { factor: 1, unit: goal.unit ?? "" };
}

export type GoalNode = { goal: Goal; children: GoalNode[]; depth: number };

/** Parent/child tree; goals whose parent is missing become roots. Roots sort by period end, then title. */
export function buildGoalTree(goals: readonly Goal[]): GoalNode[] {
  const ids = new Set(goals.map((g) => g.id));
  const byParent = new Map<string | null, Goal[]>();
  for (const g of goals) {
    const key = g.parentId && ids.has(g.parentId) ? g.parentId : null;
    byParent.set(key, [...(byParent.get(key) ?? []), g]);
  }
  const order = (a: Goal, b: Goal) => a.periodEnd.localeCompare(b.periodEnd) || a.title.localeCompare(b.title);
  const build = (parent: string | null, depth: number, seen: Set<string>): GoalNode[] =>
    (byParent.get(parent) ?? [])
      .sort(order)
      .filter((g) => !seen.has(g.id))
      .map((g) => ({ goal: g, depth, children: build(g.id, depth + 1, new Set([...seen, g.id])) }));
  return build(null, 0, new Set());
}

/** True when making `parentId` the parent of `id` would create a cycle (or self-parent). */
export function wouldCreateCycle(goals: readonly Goal[], id: string, parentId: string | null): boolean {
  const parents = new Map(goals.map((g) => [g.id, g.parentId]));
  let cursor: string | null = parentId;
  for (let i = 0; cursor && i <= goals.length; i++) {
    if (cursor === id) return true;
    cursor = parents.get(cursor) ?? null;
  }
  return false;
}

export function isAchieved(goal: Goal, progress: GoalProgress): boolean {
  return goal.status === "done" || (progress.ratio != null && progress.ratio >= 1);
}

export function goalProgressMap(goals: readonly Goal[], ctx: ProgressContext): Record<string, GoalProgress> {
  return Object.fromEntries(goals.map((g) => [g.id, goalProgress(g, ctx)]));
}

/** Number shown to the owner (display units), trimmed to at most 1 decimal. */
export function formatGoalNumber(baseValue: number, factor: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(baseValue / factor);
}
