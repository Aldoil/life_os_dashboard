type Ranked = { id: number; countryCode: string };

/**
 * Poland first: Polish matches keep their upstream order and come before
 * foreign ones. Duplicates (same upstream id) are removed; output is capped.
 */
export function rankPolandFirst<T extends Ranked>(
  polish: T[],
  global: T[],
  limit = 8,
): T[] {
  const seen = new Set<number>();
  const merged: T[] = [];
  for (const item of [
    ...polish,
    ...global.filter((item) => item.countryCode !== "PL"),
  ]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged.slice(0, limit);
}
