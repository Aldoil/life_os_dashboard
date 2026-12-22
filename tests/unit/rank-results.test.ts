import { describe, expect, it } from "vitest";
import { rankPolandFirst } from "@/lib/integrations/open-meteo/rank-results";

const pl = (id: number) => ({ id, countryCode: "PL" });
const de = (id: number) => ({ id, countryCode: "DE" });

describe("rankPolandFirst", () => {
  it("puts Polish matches before foreign ones", () => {
    const result = rankPolandFirst([pl(1), pl(2)], [de(10), pl(1), de(11)]);
    expect(result.map((r) => r.id)).toEqual([1, 2, 10, 11]);
  });

  it("removes duplicates and caps the list", () => {
    const polish = Array.from({ length: 6 }, (_, i) => pl(i));
    const foreign = Array.from({ length: 6 }, (_, i) => de(100 + i));
    expect(rankPolandFirst(polish, foreign, 8)).toHaveLength(8);
  });

  it("falls back to foreign results when nothing matches in Poland", () => {
    expect(rankPolandFirst([], [de(1)]).map((r) => r.id)).toEqual([1]);
  });
});
