import type { WatchItem } from "./types";

/** Synthetic titles for the labeled demo mode (invented; no covers, never persisted). */
export function buildDemoWatchlist(): WatchItem[] {
  const item = (n: number, extra: Partial<WatchItem>): WatchItem => ({
    id: `demo-${n}`,
    kind: "movie",
    title: `Demo ${n}`,
    releaseYear: null,
    tmdbId: null,
    posterPath: null,
    status: "want",
    watchedOn: null,
    rating: null,
    notes: null,
    createdAt: `2026-12-${String(10 + n).padStart(2, "0")}T10:00:00Z`,
    ...extra,
  });
  return [
    item(1, { title: "Demo: Film o kosmosie", releaseYear: 2021 }),
    item(2, { title: "Demo: Serial kryminalny", kind: "tv", releaseYear: 2019 }),
    item(3, { title: "Demo: Komedia", releaseYear: 2015, status: "watched", watchedOn: "2026-12-05", rating: 8, notes: "Syntetyczna notatka." }),
    item(4, { title: "Demo: Dramat", kind: "tv", releaseYear: 2022, status: "watched", watchedOn: "2026-11-20", rating: 6 }),
    item(5, { title: "Demo: Film bez roku" }),
    item(6, { title: "Demo: Serial w trakcie", kind: "tv", releaseYear: 2024, status: "watching" }),
  ];
}
