import { normalizeIngredients, normalizeTags } from "./recipes";
import type { MealType, RecipeDraft } from "./types";

/**
 * Pure parser for a recipe page the owner pasted: reads only public structured data
 * (schema.org Recipe JSON-LD, OpenGraph meta). No crawling; anything missing stays null/empty.
 */

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code = body[1]?.toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED[body.toLowerCase()] ?? match;
  });
}

const plain = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const text = decodeEntities(value.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  return text || null;
};

/** ISO-8601 duration (PT1H30M, P0DT45M) to whole minutes; null when unparsable or zero. */
export function parseIsoDuration(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i.exec(value.trim());
  if (!match) return null;
  const minutes = Number(match[1] ?? 0) * 1440 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
  return minutes > 0 ? minutes : null;
}

export function guessMealType(text: string): MealType | null {
  const s = text.toLowerCase();
  const rules: Array<[RegExp, MealType]> = [
    [/breakfast|brunch|śniadani|sniadani/, "breakfast"],
    [/soup|chowder|broth|zup[aąyę]|rosół|rosol|krem z/, "soup"],
    [/drink|beverage|cocktail|smoothie|napój|napoj|koktajl/, "drink"],
    [/bread|baking|bake|chleb|bułk|bulk|pieczyw|wypiek/, "baking"],
    [/dessert|cake|cookie|pudding|ice cream|deser|ciast|lody/, "dessert"],
    [/snack|appetizer|starter|przekąsk|przekask|przystaw/, "snack"],
    [/supper|kolacj/, "dinner"],
    [/lunch|dinner|main|entr[ée]e|obiad|danie g[łl]ówne|danie glowne/, "lunch"],
  ];
  return rules.find(([re]) => re.test(s))?.[1] ?? null;
}

function collectNodes(value: unknown, out: Record<string, unknown>[], depth = 0): void {
  if (depth > 6 || value == null) return;
  if (Array.isArray(value)) {
    for (const item of value) collectNodes(item, out, depth + 1);
  } else if (typeof value === "object") {
    const node = value as Record<string, unknown>;
    out.push(node);
    if (node["@graph"]) collectNodes(node["@graph"], out, depth + 1);
  }
}

function isRecipe(node: Record<string, unknown>): boolean {
  const type = node["@type"];
  const types = Array.isArray(type) ? type : [type];
  return types.some((t) => typeof t === "string" && t.toLowerCase().endsWith("recipe"));
}

function jsonLdRecipe(html: string): Record<string, unknown> | null {
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    try {
      const nodes: Record<string, unknown>[] = [];
      collectNodes(JSON.parse((match[1] ?? "").trim()), nodes);
      const recipe = nodes.find(isRecipe);
      if (recipe) return recipe;
    } catch {
      // Invalid JSON-LD block: try the next one.
    }
  }
  return null;
}

function metaContent(html: string): Map<string, string> {
  const meta = new Map<string, string>();
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const a of tag[0].matchAll(/([a-zA-Z:_-]+)\s*=\s*("([^"]*)"|'([^']*)')/g))
      attrs.set(a[1]!.toLowerCase(), a[3] ?? a[4] ?? "");
    const key = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    const content = attrs.get("content");
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  return meta;
}

function absoluteHttp(value: unknown, base: string): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const candidate =
    typeof raw === "string" ? raw : raw && typeof raw === "object" ? (raw as { url?: unknown }).url : null;
  if (typeof candidate !== "string" || !candidate.trim()) return null;
  try {
    const url = new URL(decodeEntities(candidate.trim()), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString().slice(0, 2000) : null;
  } catch {
    return null;
  }
}

function instructionLines(value: unknown, depth = 0): string[] {
  if (depth > 4 || value == null) return [];
  if (typeof value === "string") {
    const text = plain(value.replace(/<br\s*\/?>|<\/(p|li)>/gi, "\n"));
    return text ? [text] : [];
  }
  if (Array.isArray(value)) return value.flatMap((v) => instructionLines(v, depth + 1));
  if (typeof value === "object") {
    const node = value as Record<string, unknown>;
    if (node.itemListElement) return instructionLines(node.itemListElement, depth + 1);
    return instructionLines(node.text ?? node.name, depth + 1);
  }
  return [];
}

function servingsOf(value: unknown): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const match = /\d+/.exec(String(raw ?? ""));
  const n = match ? Number(match[0]) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
}

const asList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap(asList)
    : typeof value === "string"
      ? value.split(",").map((v) => plain(v) ?? "")
      : [];

export function parseRecipePage(html: string, pageUrl: string): RecipeDraft {
  const recipe = jsonLdRecipe(html);
  const meta = metaContent(html);
  const metaTitle = plain(meta.get("og:title") ?? meta.get("twitter:title"));
  const pageTitle = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);
  const metaImage = absoluteHttp(meta.get("og:image") ?? meta.get("twitter:image"), pageUrl);

  if (!recipe) {
    const title = metaTitle ?? pageTitle;
    return {
      title: title ? title.slice(0, 160) : null,
      imageUrl: metaImage,
      ingredients: [],
      instructions: null,
      servings: null,
      totalMinutes: null,
      mealType: null,
      tags: [],
      found: title || metaImage ? "meta" : "none",
    };
  }

  const name = plain(recipe.name) ?? metaTitle ?? pageTitle;
  const category = asList(recipe.recipeCategory).join(" ");
  const keywords = asList(recipe.keywords);
  const cuisine = asList(recipe.recipeCuisine);
  const total =
    parseIsoDuration(recipe.totalTime) ??
    (() => {
      const sum = (parseIsoDuration(recipe.prepTime) ?? 0) + (parseIsoDuration(recipe.cookTime) ?? 0);
      return sum > 0 ? sum : null;
    })();
  const instructions = instructionLines(recipe.recipeInstructions).join("\n").slice(0, 10000);

  return {
    title: name ? name.slice(0, 160) : null,
    imageUrl: absoluteHttp(recipe.image, pageUrl) ?? metaImage,
    ingredients: normalizeIngredients(
      (Array.isArray(recipe.recipeIngredient) ? recipe.recipeIngredient : [])
        .map(plain)
        .filter((v): v is string => v != null),
    ),
    instructions: instructions || null,
    servings: servingsOf(recipe.recipeYield),
    totalMinutes: total != null && total <= 10080 ? total : null,
    mealType: guessMealType(category) ?? guessMealType(`${name ?? ""} ${keywords.join(" ")}`),
    tags: normalizeTags([...cuisine, ...asList(recipe.recipeCategory), ...keywords]).slice(0, 8),
    found: "recipe",
  };
}
