export const GOAL_PERIODS = ["day", "week", "month", "quarter", "year"] as const;
export type GoalPeriod = (typeof GOAL_PERIODS)[number];

export const GOAL_STATUSES = ["active", "done", "archived"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/** Allowlisted metric links (docs/modules/planner.md). finance.* is not offered: there is no finance module yet. */
export const GOAL_METRIC_KEYS = [
  "sport.running.distance_m",
  "sport.training.duration_sec",
  "planner.tasks.completed",
] as const;
export type GoalMetricKey = (typeof GOAL_METRIC_KEYS)[number];

/** Metric values are stored in base units; `factor` converts to the display unit. */
export const GOAL_METRICS: Record<GoalMetricKey, { unit: string; factor: number; source: "sport" | "planner" }> = {
  "sport.running.distance_m": { unit: "km", factor: 1000, source: "sport" },
  "sport.training.duration_sec": { unit: "h", factor: 3600, source: "sport" },
  "planner.tasks.completed": { unit: "", factor: 1, source: "planner" },
};

/** A goal without a `target` is a checkbox goal (status done = achieved). Targets/progress are in base units. */
export type Goal = {
  id: string;
  title: string;
  parentId: string | null;
  period: GoalPeriod;
  periodStart: string;
  periodEnd: string;
  target: number | null;
  unit: string | null;
  metricKey: GoalMetricKey | null;
  manualProgress: number | null;
  status: GoalStatus;
};

export type GoalProgress = {
  /** Base units; null = unknown (never shown as zero). */
  actual: number | null;
  /** actual / target, uncapped; null when unknown. */
  ratio: number | null;
  reason: "sportUnavailable" | "noSportData" | "notSet" | null;
};

/** next-intl keys cannot contain dots, so metric keys map to underscore message keys. */
export function metricMessageKey(key: GoalMetricKey): string {
  return key.replaceAll(".", "_");
}
