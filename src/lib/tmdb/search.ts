import "server-only";

import { z } from "zod";
import type { TitleSuggestion } from "@/features/watchlist/types";

/**
 * The Movie Database (TMDB) v3 multi search: GET https://api.themoviedb.org/3/search/multi
 * (query, language, page, include_adult), authenticated with the "API Read Access Token" as a Bearer
 * header (https://developer.themoviedb.org/docs/authentication-application). Poster URLs are built from
 * `poster_path` as https://image.tmdb.org/t/p/{size}{path} (https://developer.themoviedb.org/docs/image-basics).
 * Disabled until TMDB_READ_ACCESS_TOKEN is configured server-side. Only the typed query leaves the app.
 * TMDB terms: attribution is shown in the UI; the data is for personal, non-commercial use.
 */

const ENDPOINT = "https://api.themoviedb.org/3/search/multi";
const TIMEOUT_MS = 6000;
const MAX_RESULTS = 8;

export class TitleSearchError extends Error {
  constructor(readonly code: "notConfigured" | "timeout" | "failed") {
    super(code);
  }
}

export const titleSearchConfigured = () => Boolean(process.env.TMDB_READ_ACCESS_TOKEN);

const hit = z.object({
  id: z.number().int().positive(),
  media_type: z.string(),
  title: z.string().optional(),
  name: z.string().optional(),
  release_date: z.string().optional().nullable(),
  first_air_date: z.string().optional().nullable(),
  poster_path: z.string().optional().nullable(),
});

const clip = (v: string | undefined) => v?.replace(/\s+/g, " ").trim().slice(0, 200) || null;

export function mapHit(raw: unknown): TitleSuggestion | null {
  const parsed = hit.safeParse(raw);
  if (!parsed.success) return null;
  const h = parsed.data;
  if (h.media_type !== "movie" && h.media_type !== "tv") return null; // people are not titles
  const title = clip(h.media_type === "movie" ? h.title : h.name);
  if (!title) return null;
  const date = (h.media_type === "movie" ? h.release_date : h.first_air_date) ?? "";
  const year = /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;
  const poster = h.poster_path && /^\/[A-Za-z0-9._-]+$/.test(h.poster_path) && h.poster_path.length <= 120 ? h.poster_path : null;
  return {
    tmdbId: h.id,
    kind: h.media_type,
    title,
    releaseYear: year != null && year >= 1870 && year <= 2100 ? year : null,
    posterPath: poster,
  };
}

export async function searchTitles(query: string, lang: "pl" | "en"): Promise<TitleSuggestion[]> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new TitleSearchError("notConfigured");
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    query,
    language: lang === "pl" ? "pl-PL" : "en-US",
    include_adult: "false",
    page: "1",
  }).toString();
  let response: Response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
  } catch (error) {
    throw new TitleSearchError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "failed");
  }
  if (!response.ok) throw new TitleSearchError("failed");
  const json: unknown = await response.json().catch(() => null);
  const results = (json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) throw new TitleSearchError("failed");
  return results.map(mapHit).filter((r): r is TitleSuggestion => r != null).slice(0, MAX_RESULTS);
}
