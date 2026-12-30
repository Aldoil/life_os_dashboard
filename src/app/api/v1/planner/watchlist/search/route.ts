import { NextResponse, type NextRequest } from "next/server";
import { titleSearchSchema } from "@/features/watchlist/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { TitleSearchError, searchTitles } from "@/lib/tmdb/search";

/** Owner-triggered title lookup (TMDB). Returns suggestions only; nothing is saved. */
export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = titleSearchSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  try {
    return NextResponse.json({ data: await searchTitles(parsed.data.q, parsed.data.lang), meta: { source: "tmdb" } });
  } catch (error) {
    const code = error instanceof TitleSearchError ? error.code : "failed";
    return code === "notConfigured"
      ? apiError(503, "NOT_CONFIGURED", "planner.watchlist.search.notConfigured")
      : apiError(502, "TITLE_SEARCH_FAILED", `planner.watchlist.search.${code}`);
  }
}
