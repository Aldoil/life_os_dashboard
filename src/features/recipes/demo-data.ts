import { addDays } from "@/features/sport/calculations";
import type { Recipe } from "./types";

/** Synthetic recipes for the labeled demo mode (never persisted; no real links). */
export function buildDemoRecipes(today: string): Recipe[] {
  const recipe = (n: number, extra: Partial<Recipe>): Recipe => ({
    id: `demo-${n}`,
    title: `Demo ${n}`,
    sourceUrl: null,
    imageUrl: null,
    mealType: "other",
    tags: [],
    ingredients: [],
    instructions: null,
    notes: null,
    servings: null,
    totalMinutes: null,
    rating: null,
    favorite: false,
    plannedDate: null,
    lastCookedOn: null,
    createdAt: `2026-12-${String(10 + n).padStart(2, "0")}T10:00:00Z`,
    ...extra,
  });
  return [
    recipe(1, { title: "Demo: owsianka z owocami", mealType: "breakfast", tags: ["szybkie", "wegetariańskie"], ingredients: ["płatki owsiane 80 g", "mleko 250 ml", "banan", "garść malin"], servings: 1, totalMinutes: 10, favorite: true }),
    recipe(2, { title: "Demo: makaron z pesto", mealType: "lunch", tags: ["szybkie", "włoskie"], ingredients: ["makaron 200 g", "pesto 3 łyżki", "parmezan", "pomidorki koktajlowe"], servings: 2, totalMinutes: 20, plannedDate: addDays(today, 1), rating: 4 }),
    recipe(3, { title: "Demo: krem z dyni", mealType: "soup", tags: ["jesień"], ingredients: ["dynia 1 kg", "cebula", "bulion 700 ml", "śmietanka 100 ml"], servings: 4, totalMinutes: 45, plannedDate: addDays(today, 3) }),
    recipe(4, { title: "Demo: sernik bez pieczenia", mealType: "dessert", tags: ["na święta"], ingredients: ["twaróg 500 g", "herbatniki 200 g", "śmietanka 200 ml"], servings: 8, totalMinutes: 40, notes: "Schłodzić całą noc." }),
    recipe(5, { title: "Demo: lemoniada imbirowa", mealType: "drink", tags: ["lato"], ingredients: ["cytryny 3", "imbir", "miód", "woda gazowana"], totalMinutes: 10 }),
  ];
}
