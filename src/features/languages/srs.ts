import { MAX_BOX, type Word } from "./types";

/**
 * Spaced-repetition light (Leitner boxes). "Known" moves a word up a box (drawn less often),
 * "not known" sends it back to box 0 (drawn most often). Nothing is ever excluded: even box 5
 * words keep a small chance so they are revisited.
 */
export const BOX_WEIGHT = [8, 4, 2, 1, 0.5, 0.25] as const;
/** Words never answered yet: drawn often, but a bit less than words the owner just missed. */
export const NEW_WEIGHT = 6;
/** A word answered within this window is unlikely to come straight back. */
export const COOLDOWN_MIN = 30;
export const COOLDOWN_FACTOR = 0.15;
export const MASTERED_BOX = 3;

type Stats = Pick<Word, "box" | "seenCount" | "knownCount" | "lastSeenAt">;

export function wordWeight(word: Stats, now: Date): number {
  if (word.seenCount === 0) return NEW_WEIGHT;
  const box = Math.min(MAX_BOX, Math.max(0, Math.trunc(word.box)));
  let weight: number = BOX_WEIGHT[box]!;
  if (word.lastSeenAt) {
    const minutes = (now.getTime() - Date.parse(word.lastSeenAt)) / 60_000;
    if (Number.isFinite(minutes) && minutes < COOLDOWN_MIN) weight *= COOLDOWN_FACTOR;
  }
  return weight;
}

/**
 * Weighted random sample without replacement (Efraimidis-Spirakis: key = u^(1/weight), take the largest).
 * `rand` must return values in [0, 1); inject a seeded one in tests.
 */
export function drawWords<T extends Stats>(words: T[], count: number, now: Date, rand: () => number = Math.random): T[] {
  return words
    .map((word) => ({ word, key: Math.pow(Math.max(rand(), Number.MIN_VALUE), 1 / wordWeight(word, now)) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, Math.max(0, count))
    .map((entry) => entry.word);
}

/** New stats after an answer. Unknown is never confused with zero: `seenCount` only counts real answers. */
export function applyAnswer(word: Stats, known: boolean, now: Date): Stats {
  return {
    box: known ? Math.min(MAX_BOX, word.box + 1) : 0,
    seenCount: word.seenCount + 1,
    knownCount: word.knownCount + (known ? 1 : 0),
    lastSeenAt: now.toISOString(),
  };
}

/** Share of words in box >= 3 (0-100); null when the list is empty. */
export function masteredPercent(words: Pick<Word, "box" | "seenCount">[]): number | null {
  if (words.length === 0) return null;
  return Math.round((words.filter((w) => w.seenCount > 0 && w.box >= MASTERED_BOX).length / words.length) * 100);
}

export const countNew = (words: Pick<Word, "seenCount">[]) => words.filter((w) => w.seenCount === 0).length;

export const SESSION_SIZE = 10;
