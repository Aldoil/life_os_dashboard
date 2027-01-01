import { describe, expect, it } from "vitest";
import { applyAnswer, countNew, drawWords, masteredPercent, wordWeight } from "@/features/languages/srs";

const now = new Date("2027-01-10T12:00:00Z");
const old = "2027-01-01T00:00:00Z";
const mk = (id: string, box: number, seen = 1) => ({ id, box, seenCount: seen, knownCount: 0, lastSeenAt: seen ? old : null });

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

describe("languages SRS", () => {
  it("weights: not known (box 0) > new > known", () => {
    expect(wordWeight(mk("a", 0), now)).toBeGreaterThan(wordWeight(mk("b", 3), now));
    expect(wordWeight(mk("a", 5), now)).toBeLessThan(wordWeight(mk("b", 1), now));
    expect(wordWeight(mk("n", 0, 0), now)).toBeGreaterThan(wordWeight(mk("k", 4), now));
  });

  it("cools down words answered moments ago", () => {
    const fresh = { ...mk("a", 0), lastSeenAt: "2027-01-10T11:50:00Z" };
    expect(wordWeight(fresh, now)).toBeLessThan(wordWeight(mk("a", 0), now));
  });

  it("applyAnswer moves boxes and counts", () => {
    expect(applyAnswer(mk("a", 2), true, now)).toMatchObject({ box: 3, seenCount: 2, knownCount: 1 });
    expect(applyAnswer(mk("a", 5), true, now).box).toBe(5);
    expect(applyAnswer(mk("a", 4), false, now)).toMatchObject({ box: 0, knownCount: 0 });
  });

  it("draws unique words, at most count, deterministic with a seed", () => {
    const words = Array.from({ length: 30 }, (_, i) => mk(`w${i}`, i % 6));
    const a = drawWords(words, 10, now, rng(1));
    expect(a).toHaveLength(10);
    expect(new Set(a.map((w) => w.id)).size).toBe(10);
    expect(drawWords(words, 10, now, rng(1)).map((w) => w.id)).toEqual(a.map((w) => w.id));
    expect(drawWords(words.slice(0, 3), 10, now)).toHaveLength(3);
    expect(drawWords([], 10, now)).toEqual([]);
  });

  it("unknown words are drawn clearly more often than well-known ones", () => {
    const words = [...Array.from({ length: 10 }, (_, i) => mk(`u${i}`, 0)), ...Array.from({ length: 10 }, (_, i) => mk(`k${i}`, 5))];
    const r = rng(7);
    let unknown = 0;
    let known = 0;
    for (let i = 0; i < 400; i++) {
      for (const w of drawWords(words, 5, now, r)) {
        if (w.id.startsWith("u")) unknown++;
        else known++;
      }
    }
    expect(unknown).toBeGreaterThan(known * 3);
    expect(known).toBeGreaterThan(0);
  });

  it("masteredPercent is null for empty and counts box >= 3 of seen words", () => {
    expect(masteredPercent([])).toBeNull();
    expect(masteredPercent([mk("a", 3), mk("b", 0), mk("c", 5, 0), mk("d", 4)])).toBe(50);
    expect(countNew([mk("a", 0, 0), mk("b", 1)])).toBe(1);
  });
});
