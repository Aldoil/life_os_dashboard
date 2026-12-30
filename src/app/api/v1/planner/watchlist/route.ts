import { NextResponse, type NextRequest } from "next/server";
import { watchInputSchema } from "@/features/watchlist/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = watchInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const p = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_watch_items")
    .insert({
      owner_id: guard.session.userId,
      kind: p.kind,
      title: p.title,
      release_year: p.releaseYear,
      tmdb_id: p.tmdbId,
      poster_path: p.tmdbId != null ? p.posterPath : null,
      status: p.status,
      watched_on: p.status === "watched" ? p.watchedOn : null,
      rating: p.status === "watched" ? p.rating : null,
      notes: p.notes,
    })
    .select("id")
    .single();
  if (error || !data) {
    // 23505 = this TMDB title is already on the list.
    return error?.code === "23505"
      ? apiError(409, "DUPLICATE", "planner.watchlist.duplicate")
      : apiError(503, "DATABASE_ERROR", "errors.database");
  }
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
