import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { findCountryCode } from "@/features/places/countries";
import { distinctValues, filterPlaces } from "@/features/places/places";
import type { Place, PlaceFilters } from "@/features/places/types";
import { distinctTags, filterRecipes, normalizeIngredients, shoppingList } from "@/features/recipes/recipes";
import type { Recipe, RecipeFilters } from "@/features/recipes/types";
import { distinctCategories, distinctPeople, filterTodos, normalizePeople } from "@/features/planner/todos";
import type { TodoFilters, TodoItem } from "@/features/planner/types";
import { distinctFolded, foldText } from "@/lib/text";

describe("foldText", () => {
  it("ignores case, Polish and other diacritics, and spacing", () => {
    expect(foldText("  Włochy ")).toBe("wlochy");
    expect(foldText("ŁÓDŹ")).toBe("lodz");
    expect(foldText("Żółć gęślą jaźń")).toBe("zolc gesla jazn");
    expect(foldText("Zürich  Straße")).toBe("zurich strasse");
    expect(foldText("Wlochy")).toBe(foldText("włochy"));
  });

  it("groups spellings and keeps the one with diacritics", () => {
    expect(distinctFolded(["Poznan", "poznań", "Kraków", "krakow", "Gdynia"], (a, b) => a.localeCompare(b))).toEqual([
      "Gdynia",
      "Kraków",
      "poznań",
    ]);
  });
});

const place = (id: string, extra: Partial<Place>): Place => ({
  id, kind: "restaurant", name: id, countryCode: null, city: null, address: null, lat: null, lng: null,
  cuisine: null, venueStyle: null, notes: null, rating: null, status: "want", visitedOn: null, createdAt: "2026-12-01T00:00:00Z", ...extra,
});
const PF: PlaceFilters = { kind: "restaurant", status: "all", country: null, city: null, cuisine: null, style: null, query: "" };

describe("places ignore diacritics and case", () => {
  const places = [
    place("a", { city: "Poznań", cuisine: "włoska", venueStyle: "śniadaniownia", name: "Śniadanie u Zenka" }),
    place("b", { city: "poznan", cuisine: "Wloska" }),
    place("c", { city: "Kraków" }),
  ];
  it("filters and searches regardless of Polish characters", () => {
    expect(filterPlaces(places, { ...PF, city: "Poznan" }).map((p) => p.id)).toEqual(["a", "b"]);
    expect(filterPlaces(places, { ...PF, city: "KRAKOW" }).map((p) => p.id)).toEqual(["c"]);
    expect(filterPlaces(places, { ...PF, cuisine: "wloska" }).map((p) => p.id)).toEqual(["a", "b"]);
    expect(filterPlaces(places, { ...PF, style: "sniadaniownia" }).map((p) => p.id)).toEqual(["a"]);
    expect(filterPlaces(places, { ...PF, query: "sniadanie u zenka" }).map((p) => p.id)).toEqual(["a"]);
    expect(filterPlaces(places, { ...PF, query: "poznań" }).map((p) => p.id)).toEqual(["a", "b"]);
  });
  it("lists one category per city/cuisine", () => {
    expect(distinctValues(places, "city")).toEqual(["Kraków", "Poznań"]);
    expect(distinctValues(places, "cuisine")).toEqual(["włoska"]);
  });
  it("finds countries typed without diacritics", () => {
    expect(findCountryCode("Wlochy", "pl")).toBe("IT");
    expect(findCountryCode("wlochy", "pl")).toBe("IT");
    expect(findCountryCode("WŁOCHY", "pl")).toBe("IT");
    expect(findCountryCode("Czechy", "pl")).toBe("CZ");
    expect(findCountryCode("Szwajcaria", "pl")).toBe("CH");
  });
});

const todo = (id: string, extra: Partial<TodoItem>): TodoItem => ({
  id, title: id, description: null, people: [], category: null, place: null, dueDate: null, dueTime: null, priority: "normal", goalId: null, recurrence: "none", durationMin: null,
  status: "todo", completedAt: null, createdAt: "2026-12-01T00:00:00Z", ...extra,
});
const TF: TodoFilters = { status: "all", category: null, person: null, place: null, from: null, to: null };

describe("to-dos ignore diacritics and case", () => {
  const items = [
    todo("a", { people: ["Łukasz"], category: "Podróże", place: "Kraków" }),
    todo("b", { people: ["lukasz", "Zoe"], category: "podroze", place: "Krakow" }),
  ];
  it("treats spellings as the same person, category and place", () => {
    expect(filterTodos(items, { ...TF, person: "LUKASZ" }).map((i) => i.id)).toEqual(["a", "b"]);
    expect(filterTodos(items, { ...TF, category: "Podroze" }).map((i) => i.id)).toEqual(["a", "b"]);
    expect(filterTodos(items, { ...TF, place: "krakow" }).map((i) => i.id)).toEqual(["a", "b"]);
    expect(distinctPeople(items)).toEqual(["Łukasz", "Zoe"]);
    expect(distinctCategories(items)).toEqual(["Podróże"]);
    expect(normalizePeople(["Łukasz", "lukasz"])).toEqual(["Łukasz"]);
  });
});

const recipe = (id: string, extra: Partial<Recipe>): Recipe => ({
  id, title: id, sourceUrl: null, imageUrl: null, mealType: "other", tags: [], ingredients: [], instructions: null,
  notes: null, servings: null, totalMinutes: null, rating: null, favorite: false, plannedDate: null, lastCookedOn: null,
  createdAt: "2026-12-01T00:00:00Z", ...extra,
});
const RF: RecipeFilters = { mealType: null, tag: null, favoritesOnly: false, plannedOnly: false, query: "", maxMinutes: null };

describe("recipes ignore diacritics and case", () => {
  const recipes = [
    recipe("a", { title: "Żurek", tags: ["Zupy"], ingredients: ["Śmietana", "jajka"], plannedDate: "2026-12-24" }),
    recipe("b", { title: "Rosół", tags: ["zupy"], ingredients: ["smietana"], plannedDate: "2026-12-25" }),
  ];
  it("searches, filters by tag, merges tags, ingredients and shopping lines", () => {
    expect(filterRecipes(recipes, { ...RF, query: "zurek" }, "2026-12-23").map((r) => r.id)).toEqual(["a"]);
    expect(filterRecipes(recipes, { ...RF, query: "rosol" }, "2026-12-23").map((r) => r.id)).toEqual(["b"]);
    expect(filterRecipes(recipes, { ...RF, tag: "ZUPY" }, "2026-12-23")).toHaveLength(2);
    expect(distinctTags(recipes)).toEqual(["Zupy"]);
    expect(normalizeIngredients(["Śmietana", "smietana ", "Jajka"])).toEqual(["Śmietana", "Jajka"]);
    expect(shoppingList(recipes, "2026-12-23", 7)).toEqual([
      { line: "Śmietana", count: 2 },
      { line: "jajka", count: 1 },
    ]);
  });
});
