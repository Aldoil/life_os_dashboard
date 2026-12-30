import "server-only";

import { createClient } from "@/lib/supabase/server";
import { WATCH_KINDS, type WatchItem, type WatchKind } from "./types";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

export function mapWatchRow(row: Row): WatchItem {
  const status = row.status === "watched" ? "watched" : row.status === "watching" ? "watching" : "want";
  const rating = typeof row.rating === "number" && row.rating >= 1 && row.rating <= 10 ? row.rating : null;
  return {
    id: String(row.id),
    kind: WATCH_KINDS.includes(row.kind as WatchKind) ? (row.kind as WatchKind) : "movie",
    title: String(row.title ?? ""),
    releaseYear: typeof row.release_year === "number" ? row.release_year : null,
    tmdbId: typeof row.tmdb_id === "number" ? row.tmdb_id : null,
    posterPath: str(row.poster_path),
    status,
    watchedOn: status === "watched" ? str(row.watched_on) : null,
    rating: status === "watched" ? rating : null,
    notes: str(row.notes),
    createdAt: String(row.created_at),
  };
}

/** Reads the owner's list through RLS; null on failure (never a fake empty list). */
export async function readWatchlist(): Promise<WatchItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_watch_items")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error || !data) return null;
  return (data as Row[]).map(mapWatchRow);
}
