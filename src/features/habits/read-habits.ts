import "server-only";

import { addDays } from "@/features/sport/calculations";
import { createClient } from "@/lib/supabase/server";
import type { Habit, HabitCheckin } from "./types";

type Row = Record<string, unknown>;

/** How far back check-ins are read (streaks are computed from this window). */
export const CHECKIN_LOOKBACK_DAYS = 400;

export function mapHabitRow(row: Row): Habit {
  const weekly = row.cadence === "weekly";
  const target = typeof row.weekly_target === "number" ? row.weekly_target : null;
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    cadence: weekly ? "weekly" : "daily",
    weeklyTarget: weekly ? (target ?? 1) : null,
    archived: row.archived === true,
    createdAt: String(row.created_at),
  };
}

/** Reads habits and recent check-ins through RLS; null on failure (never a fake empty list). */
export async function readHabits(today: string): Promise<{ habits: Habit[]; checkins: HabitCheckin[] } | null> {
  const supabase = await createClient();
  const [habits, checkins] = await Promise.all([
    supabase.from("planner_habits").select("*").order("created_at", { ascending: true }).limit(200),
    supabase
      .from("planner_habit_checkins")
      .select("habit_id, local_date")
      .gte("local_date", addDays(today, -CHECKIN_LOOKBACK_DAYS))
      .limit(20000),
  ]);
  if (habits.error || checkins.error) return null;
  return {
    habits: (habits.data as Row[]).map(mapHabitRow),
    checkins: (checkins.data as Row[]).map((c) => ({ habitId: String(c.habit_id), localDate: String(c.local_date) })),
  };
}
