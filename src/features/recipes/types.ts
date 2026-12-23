export const MEAL_TYPES = [
  "breakfast",
  "lunch",
  "dinner",
  "soup",
  "dessert",
  "snack",
  "drink",
  "baking",
  "other",
] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_EMOJI: Record<MealType, string> = {
  breakfast: "🍳",
  lunch: "🍝",
  dinner: "🥗",
  soup: "🍲",
  dessert: "🍰",
  snack: "🥨",
  drink: "🍹",
  baking: "🥖",
  other: "🍽️",
};

/** A saved recipe. Unknown values stay null; ingredients are plain text lines. */
export type Recipe = {
  id: string;
  title: string;
  sourceUrl: string | null;
  /** Hotlinked address only; no copy is stored. */
  imageUrl: string | null;
  mealType: MealType;
  tags: string[];
  ingredients: string[];
  instructions: string | null;
  notes: string | null;
  servings: number | null;
  totalMinutes: number | null;
  rating: number | null;
  favorite: boolean;
  /** Local calendar date (YYYY-MM-DD) when it is planned to be cooked. */
  plannedDate: string | null;
  lastCookedOn: string | null;
  createdAt: string;
};

export type RecipeFilters = {
  mealType: MealType | null;
  tag: string | null;
  favoritesOnly: boolean;
  /** Only recipes with a planned date today or later. */
  plannedOnly: boolean;
  query: string;
  /** Maximum total minutes; recipes with unknown time never match an active limit. */
  maxMinutes: number | null;
};

/** Draft returned by the link importer; every field may be null. Nothing is saved. */
export type RecipeDraft = {
  title: string | null;
  imageUrl: string | null;
  ingredients: string[];
  instructions: string | null;
  servings: number | null;
  totalMinutes: number | null;
  mealType: MealType | null;
  tags: string[];
  /** Which structured data was found: "recipe" (schema.org Recipe), "meta" (OpenGraph only), "none". */
  found: "recipe" | "meta" | "none";
};
