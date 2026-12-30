import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { buildDemoWatchlist } from "@/features/watchlist/demo-data";
import { watchInputSchema, watchPatchSchema, titleSearchSchema } from "@/features/watchlist/schemas";
import { alreadyListed, averageRating, countByStatus, filterItems, posterUrl, sortItems } from "@/features/watchlist/watchlist";
import { mapHit } from "@/lib/tmdb/search";


describe("watchlist helpers", () => {
  const items = buildDemoWatchlist();
  it("sorts unwatched first, then watched by date", () => {
    const sorted = sortItems(items);
    expect(sorted[0]!.status).toBe("watching");
    expect(sorted.slice(1, 4).every((i) => i.status === "want")).toBe(true);
    expect(sorted[4]!.watchedOn).toBe("2026-12-05");
  });
  it("rejects a score on an item that is only being watched", () => {
    expect(watchInputSchema.safeParse({ kind: "tv", title: "A", status: "watching", rating: 7 }).success).toBe(false);
    expect(watchInputSchema.safeParse({ kind: "tv", title: "A", status: "watching" }).success).toBe(true);
  });
  it("filters by kind, status and accent-insensitive title", () => {
    expect(filterItems(items, { kind: "tv", status: "all", query: "" })).toHaveLength(3);
    expect(filterItems(items, { kind: "all", status: "watched", query: "" })).toHaveLength(2);
    expect(filterItems(items, { kind: "all", status: "all", query: "KOMEDIA" })).toHaveLength(1);
  });
  it("average is null (not 0) without ratings", () => {
    expect(averageRating([])).toBeNull();
    expect(averageRating(items.filter((i) => i.rating == null))).toBeNull();
    expect(averageRating(items)).toBe(7);
  });
  it("counts and duplicate detection", () => {
    expect(countByStatus(items)).toEqual({ want: 3, watching: 1, watched: 2 });
    expect(alreadyListed([{ ...items[0]!, tmdbId: 5 }], "movie", 5)).toBe(true);
    expect(alreadyListed([{ ...items[0]!, tmdbId: 5 }], "tv", 5)).toBe(false);
  });
  it("builds poster URLs only from safe paths", () => {
    expect(posterUrl("/abc.jpg")).toBe("https://image.tmdb.org/t/p/w154/abc.jpg");
    expect(posterUrl("/../evil")).toBeNull();
    expect(posterUrl("https://evil.example/x.jpg")).toBeNull();
    expect(posterUrl(null)).toBeNull();
  });
});

describe("watchlist schemas", () => {
  it("rejects rating or date on an unwatched item and out-of-range scores", () => {
    expect(watchInputSchema.safeParse({ kind: "movie", title: "A", rating: 5 }).success).toBe(false);
    expect(watchInputSchema.safeParse({ kind: "movie", title: "A", status: "watched", rating: 11 }).success).toBe(false);
    expect(watchInputSchema.safeParse({ kind: "movie", title: "A", status: "watched", rating: 10, watchedOn: "2026-12-01" }).success).toBe(true);
  });
  it("rejects unsafe poster paths and bad years; unknown stays null", () => {
    expect(watchInputSchema.safeParse({ kind: "tv", title: "A", posterPath: "//evil.example" }).success).toBe(false);
    expect(watchInputSchema.safeParse({ kind: "tv", title: "A", releaseYear: 1500 }).success).toBe(false);
    const ok = watchInputSchema.parse({ kind: "tv", title: " A " });
    expect(ok).toMatchObject({ title: "A", releaseYear: null, tmdbId: null, posterPath: null, rating: null });
  });
  it("patch needs a field; search needs 2+ chars", () => {
    expect(watchPatchSchema.safeParse({}).success).toBe(false);
    expect(watchPatchSchema.safeParse({ rating: null }).success).toBe(true);
    expect(titleSearchSchema.safeParse({ q: "a" }).success).toBe(false);
    expect(titleSearchSchema.parse({ q: "ab" }).lang).toBe("en");
  });
});

describe("TMDB hit mapping", () => {
  it("maps movies and series with year and poster", () => {
    expect(mapHit({ id: 1, media_type: "movie", title: "Film", release_date: "2010-07-16", poster_path: "/p.jpg" }))
      .toEqual({ tmdbId: 1, kind: "movie", title: "Film", releaseYear: 2010, posterPath: "/p.jpg" });
    expect(mapHit({ id: 2, media_type: "tv", name: "Serial", first_air_date: "2019-01-01" }))
      .toMatchObject({ kind: "tv", title: "Serial", releaseYear: 2019, posterPath: null });
  });
  it("drops people, malformed hits, empty dates and unsafe posters", () => {
    expect(mapHit({ id: 3, media_type: "person", name: "X" })).toBeNull();
    expect(mapHit({ media_type: "movie", title: "no id" })).toBeNull();
    expect(mapHit({ id: 4, media_type: "movie", title: "T", release_date: "", poster_path: "/a/../b" })).toMatchObject({ releaseYear: null, posterPath: null });
  });
});
