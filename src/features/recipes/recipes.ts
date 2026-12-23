import { addDays } from "@/features/sport/calculations";
import { distinctFolded, foldText } from "@/lib/text";
import type { MealType, Recipe, RecipeFilters } from "./types";

const clean = (value: string) => value.replace(/\s+/g, " ").trim();

/** Trim, drop empties, de-duplicate case-insensitively (first spelling wins), cap length. */
export function normalizeList(values: readonly string[], max: number, maxLength: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const value = clean(raw).slice(0, maxLength);
    const key = foldText(value);
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length >= max) break;
  }
  return out;
}

/** Ingredients keep order and duplicates are removed only when identical ignoring case. */
export const normalizeIngredients = (lines: readonly string[]) => normalizeList(lines, 100, 200);
export const normalizeTags = (tags: readonly string[]) => normalizeList(tags, 20, 40);

/** Splits a multi-line textarea into ingredient lines (strips list bullets). */
export function parseIngredientText(text: string): string[] {
  return normalizeIngredients(text.split(/\r?\n/).map((line) => line.replace(/^\s*[-*•·]\s*/, "")));
}

export function distinctTags(recipes: readonly Recipe[]): string[] {
  return distinctFolded(
    recipes.flatMap((r) => r.tags),
    (a, b) => a.localeCompare(b, "pl"),
  );
}

export function filterRecipes(recipes: readonly Recipe[], filters: RecipeFilters, today: string): Recipe[] {
  const query = foldText(filters.query);
  const tag = filters.tag ? foldText(filters.tag) : null;
  return recipes.filter((recipe) => {
    if (filters.mealType && recipe.mealType !== filters.mealType) return false;
    if (tag && !recipe.tags.some((t) => foldText(t) === tag)) return false;
    if (filters.favoritesOnly && !recipe.favorite) return false;
    if (filters.plannedOnly && !(recipe.plannedDate && recipe.plannedDate >= today)) return false;
    if (filters.maxMinutes != null && !(recipe.totalMinutes != null && recipe.totalMinutes <= filters.maxMinutes))
      return false;
    if (query) {
      const haystack = [recipe.title, recipe.notes ?? "", ...recipe.tags, ...recipe.ingredients]
        .map(foldText)
        .join(" ");
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/** Upcoming planned (soonest first), then the rest newest first. Past planned dates count as unplanned. */
export function sortRecipes(recipes: readonly Recipe[], today: string): Recipe[] {
  const upcoming = (r: Recipe) => r.plannedDate != null && r.plannedDate >= today;
  return [...recipes].sort((a, b) => {
    if (upcoming(a) !== upcoming(b)) return upcoming(a) ? -1 : 1;
    if (upcoming(a) && upcoming(b)) return (a.plannedDate ?? "").localeCompare(b.plannedDate ?? "");
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/**
 * Combined shopping list for recipes planned within [today, today + days).
 * Identical lines (ignoring case) are merged and counted, never summed numerically,
 * because ingredient quantities are free text.
 */
export function shoppingList(
  recipes: readonly Recipe[],
  today: string,
  days: number,
): { line: string; count: number }[] {
  const end = addDays(today, days);
  const map = new Map<string, { line: string; count: number }>();
  for (const recipe of recipes) {
    if (!recipe.plannedDate || recipe.plannedDate < today || recipe.plannedDate >= end) continue;
    for (const line of recipe.ingredients) {
      const key = foldText(line);
      const entry = map.get(key);
      if (entry) entry.count += 1;
      else map.set(key, { line, count: 1 });
    }
  }
  return [...map.values()];
}

export function countByMealType(recipes: readonly Recipe[]): Partial<Record<MealType, number>> {
  const counts: Partial<Record<MealType, number>> = {};
  for (const recipe of recipes) counts[recipe.mealType] = (counts[recipe.mealType] ?? 0) + 1;
  return counts;
}

/** "1 h 30 min" style label; null when unknown. */
export function formatMinutes(minutes: number | null): string | null {
  if (minutes == null || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}
