import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { normalizeIngredients, normalizeTags } from "./recipes";
import { MEAL_TYPES } from "./types";

const isoDate = z.string().refine(isValidIsoDate, "invalid date");

const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "invalid url");

/** Empty / whitespace becomes null. */
const text = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => (v ? v : null));
const url = () =>
  z.union([z.literal(""), z.null(), z.undefined(), httpUrl]).transform((v) => (v ? v : null));
const int = (min: number, max: number) =>
  z.number().int().min(min).max(max).nullish().transform((v) => v ?? null);

export const recipeInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  sourceUrl: url(),
  imageUrl: url(),
  mealType: z.enum(MEAL_TYPES).default("other"),
  tags: z.array(z.string().max(60)).max(40).default([]).transform(normalizeTags),
  ingredients: z.array(z.string().max(400)).max(200).default([]).transform(normalizeIngredients),
  instructions: text(10000),
  notes: text(2000),
  servings: int(1, 100),
  totalMinutes: int(1, 10080),
  rating: int(1, 5),
  favorite: z.boolean().default(false),
  plannedDate: isoDate.nullish().transform((v) => v ?? null),
});
export type RecipeInput = z.infer<typeof recipeInputSchema>;

const textPatch = (max: number) =>
  z.string().trim().max(max).nullable().optional()
    .transform((v) => (v === undefined ? undefined : v || null));
const urlPatch = () =>
  z.union([z.literal(""), z.null(), httpUrl]).optional()
    .transform((v) => (v === undefined ? undefined : v || null));

/** Partial update: undefined = unchanged; null / empty clears optional fields. */
export const recipePatchSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    sourceUrl: urlPatch(),
    imageUrl: urlPatch(),
    mealType: z.enum(MEAL_TYPES).optional(),
    tags: z.array(z.string().max(60)).max(40).transform(normalizeTags).optional(),
    ingredients: z.array(z.string().max(400)).max(200).transform(normalizeIngredients).optional(),
    instructions: textPatch(10000),
    notes: textPatch(2000),
    servings: z.number().int().min(1).max(100).nullable().optional(),
    totalMinutes: z.number().int().min(1).max(10080).nullable().optional(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    favorite: z.boolean().optional(),
    plannedDate: isoDate.nullable().optional(),
    lastCookedOn: isoDate.nullable().optional(),
  })
  .refine((v) => Object.values(v).some((value) => value !== undefined), { message: "empty patch" });
export type RecipePatch = z.infer<typeof recipePatchSchema>;

export const importRequestSchema = z.object({ url: httpUrl });
