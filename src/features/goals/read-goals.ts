import "server-only";

import { createClient } from "@/lib/supabase/server";
import { GOAL_METRIC_KEYS, GOAL_PERIODS, GOAL_STATUSES, type Goal } from "./types";

type Row = Record<string, unknown>;
const num = (v: unknown) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);

export function mapGoalRow(row: Row): Goal {
  const metric = (GOAL_METRIC_KEYS as readonly string[]).includes(String(row.metric_key)) ? (row.metric_key as Goal["metricKey"]) : null;
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    parentId: typeof row.parent_id === "string" ? row.parent_id : null,
    period: (GOAL_PERIODS as readonly string[]).includes(String(row.period)) ? (row.period as Goal["period"]) : "month",
    periodStart: String(row.period_start),
    periodEnd: String(row.period_end),
    target: num(row.target),
    unit: typeof row.unit === "string" && row.unit ? row.unit : null,
    metricKey: metric,
    manualProgress: num(row.manual_progress),
    status: (GOAL_STATUSES as readonly string[]).includes(String(row.status)) ? (row.status as Goal["status"]) : "active",
  };
}

/** Reads the owner's goals through RLS; null on failure (never a fake empty list). */
export async function readGoals(): Promise<Goal[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_goals")
    .select("*")
    .order("period_end", { ascending: true })
    .limit(500);
  if (error || !data) return null;
  return (data as Row[]).map(mapGoalRow);
}
