export const WATCH_KINDS = ["movie", "tv"] as const;
export type WatchKind = (typeof WATCH_KINDS)[number];
export const WATCH_STATUSES = ["want", "watching", "watched"] as const;
export type WatchStatus = (typeof WATCH_STATUSES)[number];

export const KIND_EMOJI: Record<WatchKind, string> = { movie: "🎬", tv: "📺" };

/** A film or series on the list. Unknown values stay null (a missing year/poster is not zero). */
export type WatchItem = {
  id: string;
  kind: WatchKind;
  title: string;
  releaseYear: number | null;
  tmdbId: number | null;
  /** TMDB file path such as "/abc.jpg"; null = no cover. */
  posterPath: string | null;
  status: WatchStatus;
  watchedOn: string | null;
  /** Private 1-10 score; null = not rated. */
  rating: number | null;
  notes: string | null;
  createdAt: string;
};

/** A suggestion from the title database (nothing is saved until the owner adds it). */
export type TitleSuggestion = {
  tmdbId: number;
  kind: WatchKind;
  title: string;
  releaseYear: number | null;
  posterPath: string | null;
};

export type WatchFilters = {
  kind: "all" | WatchKind;
  status: "all" | WatchStatus;
  query: string;
};
