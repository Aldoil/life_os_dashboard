import { foldText } from "@/lib/text";
import type { WatchFilters, WatchItem } from "./types";

export const posterUrl = (path: string | null, size: "w154" | "w342" = "w154") =>
  path && /^\/[A-Za-z0-9._-]+$/.test(path) ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export function filterItems(items: WatchItem[], f: WatchFilters): WatchItem[] {
  const q = foldText(f.query.trim());
  return items.filter(
    (i) =>
      (f.kind === "all" || i.kind === f.kind) &&
      (f.status === "all" || i.status === f.status) &&
      (!q || foldText(i.title).includes(q)),
  );
}

const ORDER = { watching: 0, want: 1, watched: 2 } as const;

/** Currently watching first, then to-watch (newest added first), then watched by watch date (newest first). */
export function sortItems(items: WatchItem[]): WatchItem[] {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) return ORDER[a.status] - ORDER[b.status];
    if (a.status === "watched") {
      const byDate = (b.watchedOn ?? "").localeCompare(a.watchedOn ?? "");
      if (byDate) return byDate;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/** Mean of the owner's 1-10 scores; null when nothing is rated (never 0). */
export function averageRating(items: WatchItem[]): number | null {
  const scores = items.map((i) => i.rating).filter((r): r is number => r != null);
  if (scores.length === 0) return null;
  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
}

export const countByStatus = (items: WatchItem[]) => ({
  want: items.filter((i) => i.status === "want").length,
  watching: items.filter((i) => i.status === "watching").length,
  watched: items.filter((i) => i.status === "watched").length,
});

export const alreadyListed = (items: WatchItem[], kind: string, tmdbId: number) =>
  items.some((i) => i.kind === kind && i.tmdbId === tmdbId);
