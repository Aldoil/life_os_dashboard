import "server-only";

import { mapActivityRow, mapRaceRow } from "@/features/sport/read-live-data";
import type { Activity, Race } from "@/features/sport/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Sport items for the planner (read-only, RLS-protected). Returns null when
 * the read fails so callers can say so instead of showing an empty calendar.
 */
export async function readSportItems(
  from: string,
  to: string,
): Promise<{ activities: Activity[]; races: Race[] } | null> {
  const supabase = await createClient();
  const [activities, races] = await Promise.all([
    supabase
      .from("activities")
      .select("*")
      .gte("local_date", from)
      .lte("local_date", to)
      .order("start_at", { ascending: true })
      .limit(1000),
    supabase
      .from("races")
      .select("*")
      .gte("race_date", from)
      .lte("race_date", to)
      .order("race_date", { ascending: true })
      .limit(200),
  ]);
  if (activities.error || races.error) return null;
  return {
    activities: (activities.data ?? []).map(mapActivityRow),
    races: (races.data ?? []).map(mapRaceRow),
  };
}
