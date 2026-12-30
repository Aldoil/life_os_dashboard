import "server-only";

import { createClient } from "@/lib/supabase/server";

/** The note for a week: `{ ok: true, body }` (body null = none), or `{ ok: false }` on read failure. */
export async function readWeeklyNote(weekStart: string): Promise<{ ok: true; body: string | null } | { ok: false }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("planner_weekly_notes").select("body").eq("week_start", weekStart).maybeSingle();
  if (error) return { ok: false };
  return { ok: true, body: typeof data?.body === "string" ? data.body : null };
}
