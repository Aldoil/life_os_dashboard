import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { WATCH_KINDS, WATCH_STATUSES } from "./types";

const isoDate = z.string().refine(isValidIsoDate, "invalid date");
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => (v ? v : null));
const textPatch = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === undefined ? undefined : v || null));
const year = z.number().int().min(1870).max(2100);
const posterPath = z.string().regex(/^\/[A-Za-z0-9._-]+$/).max(120);
const rating = z.number().int().min(1).max(10);

export const watchInputSchema = z
  .object({
    kind: z.enum(WATCH_KINDS),
    title: z.string().trim().min(1).max(200),
    releaseYear: year.nullish().transform((v) => v ?? null),
    tmdbId: z.number().int().positive().nullish().transform((v) => v ?? null),
    posterPath: posterPath.nullish().transform((v) => v ?? null),
    status: z.enum(WATCH_STATUSES).default("want"),
    watchedOn: isoDate.nullish().transform((v) => v ?? null),
    rating: rating.nullish().transform((v) => v ?? null),
    notes: text(2000),
  })
  .refine((v) => v.status === "watched" || (v.rating == null && v.watchedOn == null), {
    message: "rating and watch date need status watched",
  });
export type WatchInput = z.infer<typeof watchInputSchema>;

export const watchPatchSchema = z
  .object({
    kind: z.enum(WATCH_KINDS).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    releaseYear: year.nullable().optional(),
    status: z.enum(WATCH_STATUSES).optional(),
    watchedOn: isoDate.nullable().optional(),
    rating: rating.nullable().optional(),
    notes: textPatch(2000),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" });
export type WatchPatch = z.infer<typeof watchPatchSchema>;

export const titleSearchSchema = z.object({
  q: z.string().trim().min(2).max(120),
  lang: z.enum(["pl", "en"]).default("en"),
});
