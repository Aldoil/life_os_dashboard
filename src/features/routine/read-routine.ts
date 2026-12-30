import "server-only";

import { addDays } from "@/features/sport/calculations";
import { createClient } from "@/lib/supabase/server";
import { normalizeWeekdays } from "./routine";
import { ROUTINE_LOOKBACK_DAYS, type Routine, type RoutineCheckin } from "./types";

type Row = Record<string, unknown>;

export function mapRoutineRow(row: Row): Routine {
  const days = Array.isArray(row.weekdays) ? normalizeWeekdays(row.weekdays.filter((d): d is number => typeof d === "number")) : [];
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    weekdays: days,
    startTime: typeof row.start_time === "string" && row.start_time ? row.start_time.slice(0, 5) : null,
    notes: typeof row.notes === "string" && row.notes ? row.notes : null,
    archived: row.archived === true,
    createdAt: String(row.created_at),
  };
}

/** Reads routines and recent completions through RLS; null on failure (never a fake empty list). */
export async function readRoutines(today: string): Promise<{ routines: Routine[]; checkins: RoutineCheckin[] } | null> {
  const supabase = await createClient();
  const [routines, checkins] = await Promise.all([
    supabase.from("planner_routines").select("*").order("created_at", { ascending: true }).limit(200),
    supabase
      .from("planner_routine_checkins")
      .select("routine_id, local_date")
      .gte("local_date", addDays(today, -ROUTINE_LOOKBACK_DAYS))
      .limit(20000),
  ]);
  if (routines.error || checkins.error) return null;
  return {
    routines: (routines.data as Row[]).map(mapRoutineRow),
    checkins: (checkins.data as Row[]).map((c) => ({ routineId: String(c.routine_id), localDate: String(c.local_date) })),
  };
}
