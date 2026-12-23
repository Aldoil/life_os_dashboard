import "server-only";

import { createClient } from "@/lib/supabase/server";
import { normalizeIngredients, normalizeTags } from "./recipes";
import { MEAL_TYPES, type MealType, type Recipe } from "./types";

type Row = Record<string, unknown>;

const str = (value: unknown) => (typeof value === "string" && value ? value : null);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

export function mapRecipeRow(row: Row): Recipe {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    sourceUrl: str(row.source_url),
    imageUrl: str(row.image_url),
    mealType: MEAL_TYPES.includes(row.meal_type as MealType) ? (row.meal_type as MealType) : "other",
    tags: normalizeTags(strings(row.tags)),
    ingredients: normalizeIngredients(strings(row.ingredients)),
    instructions: str(row.instructions),
    notes: str(row.notes),
    servings: num(row.servings),
    totalMinutes: num(row.total_minutes),
    rating: num(row.rating),
    favorite: row.favorite === true,
    plannedDate: str(row.planned_date),
    lastCookedOn: str(row.last_cooked_on),
    createdAt: String(row.created_at),
  };
}

/** Reads the owner's recipes through RLS; null on failure (never a fake empty list). */
export async function readRecipes(): Promise<Recipe[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error || !data) return null;
  return (data as Row[]).map(mapRecipeRow);
}
