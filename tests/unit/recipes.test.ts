import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { guessMealType, parseIsoDuration, parseRecipePage } from "@/features/recipes/import-parse";
import {
  distinctTags,
  filterRecipes,
  formatMinutes,
  parseIngredientText,
  shoppingList,
  sortRecipes,
} from "@/features/recipes/recipes";
import { importRequestSchema, recipeInputSchema, recipePatchSchema } from "@/features/recipes/schemas";
import type { Recipe, RecipeFilters } from "@/features/recipes/types";
import { isPublicAddress, parseImportUrl } from "@/lib/recipe-import/safe-fetch";

const TODAY = "2026-12-23";

const make = (n: number, extra: Partial<Recipe> = {}): Recipe => ({
  id: `r${n}`,
  title: `Recipe ${n}`,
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

const NO_FILTERS: RecipeFilters = { mealType: null, tag: null, favoritesOnly: false, plannedOnly: false, query: "", maxMinutes: null };

describe("recipe list logic", () => {
  const recipes = [
    make(1, { title: "Owsianka", mealType: "breakfast", tags: ["Szybkie"], ingredients: ["Płatki owsiane"], totalMinutes: 10, favorite: true }),
    make(2, { title: "Makaron", mealType: "lunch", tags: ["szybkie", "włoskie"], ingredients: ["makaron 200 g", "pesto"], totalMinutes: 25, plannedDate: "2026-12-25" }),
    make(3, { title: "Sernik", mealType: "dessert", plannedDate: "2026-12-20" }),
  ];

  it("filters by meal type, tag (case-insensitive), favorites, planned and time", () => {
    expect(filterRecipes(recipes, { ...NO_FILTERS, mealType: "lunch" }, TODAY).map((r) => r.id)).toEqual(["r2"]);
    expect(filterRecipes(recipes, { ...NO_FILTERS, tag: "SZYBKIE" }, TODAY).map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(filterRecipes(recipes, { ...NO_FILTERS, favoritesOnly: true }, TODAY).map((r) => r.id)).toEqual(["r1"]);
    // A past planned date is not "planned" any more.
    expect(filterRecipes(recipes, { ...NO_FILTERS, plannedOnly: true }, TODAY).map((r) => r.id)).toEqual(["r2"]);
    // Unknown time never matches an active limit (unknown is not zero).
    expect(filterRecipes(recipes, { ...NO_FILTERS, maxMinutes: 15 }, TODAY).map((r) => r.id)).toEqual(["r1"]);
    expect(filterRecipes(recipes, { ...NO_FILTERS, maxMinutes: 30 }, TODAY).map((r) => r.id)).toEqual(["r1", "r2"]);
  });

  it("searches title, tags, ingredients", () => {
    expect(filterRecipes(recipes, { ...NO_FILTERS, query: "pesto" }, TODAY).map((r) => r.id)).toEqual(["r2"]);
    expect(filterRecipes(recipes, { ...NO_FILTERS, query: "owsian" }, TODAY).map((r) => r.id)).toEqual(["r1"]);
    expect(filterRecipes(recipes, { ...NO_FILTERS, query: "xyz" }, TODAY)).toEqual([]);
  });

  it("sorts upcoming planned first (soonest), then newest", () => {
    expect(sortRecipes(recipes, TODAY).map((r) => r.id)).toEqual(["r2", "r3", "r1"]);
  });

  it("collects distinct tags case-insensitively", () => {
    expect(distinctTags(recipes)).toEqual(["Szybkie", "włoskie"]);
  });

  it("builds a shopping list for the planned window, merging identical lines", () => {
    const planned = [
      make(1, { plannedDate: "2026-12-24", ingredients: ["Masło", "jajka 4"] }),
      make(2, { plannedDate: "2026-12-26", ingredients: ["masło", "mleko"] }),
      make(3, { plannedDate: "2026-12-30", ingredients: ["poza oknem"] }),
      make(4, { plannedDate: "2026-12-22", ingredients: ["przeszłość"] }),
      make(5, { ingredients: ["bez daty"] }),
    ];
    expect(shoppingList(planned, TODAY, 7)).toEqual([
      { line: "Masło", count: 2 },
      { line: "jajka 4", count: 1 },
      { line: "mleko", count: 1 },
    ]);
  });

  it("parses ingredient text and formats minutes", () => {
    expect(parseIngredientText("- mąka 200 g\n\n• Mąka 200 g\n  cukier  ")).toEqual(["mąka 200 g", "cukier"]);
    expect(formatMinutes(90)).toBe("1 h 30 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(null)).toBeNull();
    expect(formatMinutes(0)).toBeNull();
  });
});

describe("recipe schemas", () => {
  it("requires a title, cleans empties and rejects non-http links", () => {
    expect(recipeInputSchema.safeParse({}).success).toBe(false);
    // Regression: optional links may be omitted entirely.
    expect(recipeInputSchema.parse({ title: "Tylko nazwa" })).toMatchObject({ sourceUrl: null, imageUrl: null });
    const ok = recipeInputSchema.parse({ title: " Zupa ", sourceUrl: "", imageUrl: null, tags: ["a", "A"], ingredients: [" x ", ""] });
    expect(ok).toMatchObject({ title: "Zupa", sourceUrl: null, imageUrl: null, tags: ["a"], ingredients: ["x"], mealType: "other", plannedDate: null });
    expect(recipeInputSchema.safeParse({ title: "x", sourceUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(recipeInputSchema.safeParse({ title: "x", plannedDate: "2026-13-40" }).success).toBe(false);
    expect(recipeInputSchema.safeParse({ title: "x", mealType: "pizza" }).success).toBe(false);
  });

  it("patch: undefined unchanged, empty clears, nothing at all rejected", () => {
    expect(recipePatchSchema.safeParse({}).success).toBe(false);
    const parsed = recipePatchSchema.parse({ notes: "", sourceUrl: "", favorite: true });
    expect(parsed.notes).toBeNull();
    expect(parsed.sourceUrl).toBeNull();
    expect(parsed.imageUrl).toBeUndefined();
    expect(parsed.favorite).toBe(true);
    expect(recipePatchSchema.safeParse({ rating: 6 }).success).toBe(false);
  });

  it("import request needs an http(s) url", () => {
    expect(importRequestSchema.safeParse({ url: "https://example.com/p" }).success).toBe(true);
    expect(importRequestSchema.safeParse({ url: "file:///etc/passwd" }).success).toBe(false);
    expect(importRequestSchema.safeParse({ url: "nope" }).success).toBe(false);
  });
});

describe("recipe page parser", () => {
  const page = (ld: unknown, extra = "") =>
    `<html><head><title>Fallback</title>${extra}<script type="application/ld+json">${JSON.stringify(ld)}</script></head></html>`;

  it("reads schema.org Recipe (inside @graph) with synthetic data", () => {
    const html = page(
      {
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebSite", name: "Site" },
          {
            "@type": ["Recipe"],
            name: "Zupa &amp; krem",
            image: [{ "@type": "ImageObject", url: "/img/zupa.jpg" }],
            recipeIngredient: ["1 kg dyni", "<b>cebula</b>", "1 kg dyni"],
            recipeInstructions: [
              { "@type": "HowToSection", itemListElement: [{ "@type": "HowToStep", text: "Pokrój." }] },
              "Ugotuj.",
            ],
            recipeYield: ["4", "4 porcje"],
            prepTime: "PT15M",
            cookTime: "PT30M",
            recipeCategory: "Zupa",
            keywords: "jesień, szybkie",
            recipeCuisine: "polska",
          },
        ],
      },
      "",
    );
    const draft = parseRecipePage(html, "https://example.com/recipes/zupa");
    expect(draft).toMatchObject({
      found: "recipe",
      title: "Zupa & krem",
      imageUrl: "https://example.com/img/zupa.jpg",
      ingredients: ["1 kg dyni", "cebula"],
      instructions: "Pokrój.\nUgotuj.",
      servings: 4,
      totalMinutes: 45,
      mealType: "soup",
    });
    expect(draft.tags).toEqual(["polska", "Zupa", "jesień", "szybkie"]);
  });

  it("falls back to OpenGraph, and to nothing", () => {
    const meta = parseRecipePage(
      `<head><meta property="og:title" content="Tytuł"><meta property="og:image" content="https://cdn.example.com/a.png"></head>`,
      "https://example.com/x",
    );
    expect(meta).toMatchObject({ found: "meta", title: "Tytuł", imageUrl: "https://cdn.example.com/a.png", ingredients: [], totalMinutes: null });
    const none = parseRecipePage("<html><body>hi</body></html>", "https://example.com/x");
    expect(none).toMatchObject({ found: "none", title: null, imageUrl: null });
  });

  it("ignores broken JSON-LD and non-http images", () => {
    const html = `<script type="application/ld+json">{broken</script>` + page({ "@type": "Recipe", name: "A", image: "javascript:alert(1)" });
    const draft = parseRecipePage(html, "https://example.com/x");
    expect(draft).toMatchObject({ found: "recipe", title: "A", imageUrl: null, servings: null, totalMinutes: null });
  });

  it("parses durations and guesses meal types", () => {
    expect(parseIsoDuration("PT1H30M")).toBe(90);
    expect(parseIsoDuration("P0DT45M")).toBe(45);
    expect(parseIsoDuration("PT0M")).toBeNull();
    expect(parseIsoDuration("soon")).toBeNull();
    expect(guessMealType("Breakfast")).toBe("breakfast");
    expect(guessMealType("kolacja")).toBe("dinner");
    expect(guessMealType("Main Course")).toBe("lunch");
    expect(guessMealType("Deser")).toBe("dessert");
    expect(guessMealType("coś innego")).toBeNull();
  });
});

describe("import SSRF guard", () => {
  it("accepts only public addresses", () => {
    for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700:4700::1111"]) expect(isPublicAddress(ip)).toBe(true);
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "not-an-ip"])
      expect(isPublicAddress(ip)).toBe(false);
  });

  it("rejects unsafe urls", () => {
    expect(() => parseImportUrl("https://example.com/a")).not.toThrow();
    for (const bad of ["ftp://example.com", "https://user:pw@example.com", "https://example.com:8080", "http://localhost/x", "http://printer.local/x", "nope"])
      expect(() => parseImportUrl(bad)).toThrow();
  });
});
