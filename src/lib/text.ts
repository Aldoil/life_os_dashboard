/**
 * Text matching that ignores case and diacritics, so "Wlochy", "wlochy" and "Włochy" are the same.
 * Used for every owner-typed label (people, categories, cities, cuisines, tags, ingredients, search).
 */
const SPECIAL: Record<string, string> = { ł: "l", ø: "o", đ: "d", ð: "d", þ: "th", æ: "ae", œ: "oe", ß: "ss", ı: "i" };

export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[łøđðþæœßı]/g, (c) => SPECIAL[c] ?? c)
    .replace(/\s+/g, " ")
    .trim();
}

const accents = (value: string) => [...value].filter((c) => c.toLowerCase() !== foldText(c)).length;

/** Of two spellings of the same label, prefer the one that keeps more diacritics ("Poznań" over "Poznan"). */
export const betterSpelling = (current: string, candidate: string) =>
  accents(candidate) > accents(current) ? candidate : current;

/** De-duplicates labels that fold to the same text; the most accented spelling represents the group. */
export function distinctFolded(values: Iterable<string>, compare: (a: string, b: string) => number): string[] {
  const byKey = new Map<string, string>();
  for (const value of values) {
    const key = foldText(value);
    if (!key) continue;
    const existing = byKey.get(key);
    byKey.set(key, existing === undefined ? value : betterSpelling(existing, value));
  }
  return [...byKey.values()].sort(compare);
}
