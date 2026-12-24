import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { isIsoCountry } from "./countries";
import { PLACE_KINDS, PLACE_STATUSES } from "./types";

const isoDate = z.string().refine(isValidIsoDate, "invalid date");
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => (v ? v : null));
const textPatch = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === undefined ? undefined : v || null));
const code = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isIsoCountry, "invalid country");
const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

export const placeInputSchema = z
  .object({
    kind: z.enum(PLACE_KINDS),
    name: z.string().trim().min(1).max(160),
    countryCode: z.union([code, z.literal(""), z.null()]).optional().transform((v) => v || null),
    city: text(120),
    address: text(300),
    lat: lat.nullish().transform((v) => v ?? null),
    lng: lng.nullish().transform((v) => v ?? null),
    cuisine: text(60),
    venueStyle: text(60),
    notes: text(2000),
    rating: z.number().int().min(1).max(5).nullish().transform((v) => v ?? null),
    status: z.enum(PLACE_STATUSES).default("want"),
    visitedOn: isoDate.nullish().transform((v) => v ?? null),
  })
  .refine((v) => (v.lat == null) === (v.lng == null), { message: "coordinates come in pairs" })
  .refine((v) => v.kind !== "country" || v.countryCode != null, { message: "country needs a code" });
export type PlaceInput = z.infer<typeof placeInputSchema>;

export const placePatchSchema = z
  .object({
    kind: z.enum(PLACE_KINDS).optional(),
    name: z.string().trim().min(1).max(160).optional(),
    countryCode: z.union([code, z.literal(""), z.null()]).optional().transform((v) => (v === undefined ? undefined : v || null)),
    city: textPatch(120),
    address: textPatch(300),
    lat: lat.nullable().optional(),
    lng: lng.nullable().optional(),
    cuisine: textPatch(60),
    venueStyle: textPatch(60),
    notes: textPatch(2000),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    status: z.enum(PLACE_STATUSES).optional(),
    visitedOn: isoDate.nullable().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), { message: "coordinates come in pairs" })
  .refine((v) => (v.lat == null) === (v.lng == null), { message: "coordinates come in pairs" });
export type PlacePatch = z.infer<typeof placePatchSchema>;

export const searchRequestSchema = z.object({
  q: z.string().trim().min(3).max(120),
  lang: z.enum(["pl", "en"]).default("en"),
});
