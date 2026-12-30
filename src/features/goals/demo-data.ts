import { periodRange } from "./goals";
import type { Goal } from "./types";

/** Synthetic demo goals relative to `today` (never persisted). */
export function buildDemoGoals(today: string): Goal[] {
  const month = periodRange("month", today);
  const week = periodRange("week", today);
  const year = periodRange("year", today);
  const g = (id: string, extra: Partial<Goal> & Pick<Goal, "title" | "period">): Goal => {
    const range = extra.period === "week" ? week : extra.period === "year" ? year : month;
    return {
      id,
      parentId: null,
      periodStart: range.start,
      periodEnd: range.end,
      target: null,
      unit: null,
      metricKey: null,
      manualProgress: null,
      status: "active",
      ...extra,
    };
  };
  return [
    g("demo-goal-year", { title: "Demo: forma na półmaraton", period: "year" }),
    g("demo-goal-run", { title: "Demo: 80 km biegania w miesiącu", period: "month", parentId: "demo-goal-year", target: 80_000, metricKey: "sport.running.distance_m" }),
    g("demo-goal-hours", { title: "Demo: 12 h treningu w miesiącu", period: "month", parentId: "demo-goal-year", target: 43_200, metricKey: "sport.training.duration_sec" }),
    g("demo-goal-tasks", { title: "Demo: domknąć 5 zadań w tygodniu", period: "week", target: 5, metricKey: "planner.tasks.completed" }),
    g("demo-goal-books", { title: "Demo: przeczytać 2 książki", period: "month", target: 2, unit: "książki", manualProgress: 1 }),
    g("demo-goal-check", { title: "Demo: umówić przegląd auta", period: "week" }),
  ];
}
