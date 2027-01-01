import { describe, expect, it } from "vitest";
import { formatTarget } from "@/features/sport/format";
import { parseTargetTime, raceInputSchema } from "@/features/sport/schemas";

describe("race edit round-trip", () => {
  it("a stored target time is shown in the form in a format the form parses back unchanged", () => {
    for (const sec of [2700, 10500, 6600, 19800, 59, 3661]) {
      expect(parseTargetTime(formatTarget(sec))).toBe(sec);
    }
  });
  it("an edited multisport payload still validates (legs, km decimals, nulls)", () => {
    const parsed = raceInputSchema.safeParse({
      title: "Gentelman Thriatlon 1/2 Ironman", sport: "multisport", raceDate: "2027-06-10", location: "Kościan",
      distanceKm: 113, targetTimeSec: null,
      legs: [{ sport: "swimming", distanceKm: 1.9, targetTimeSec: 2700 }, { sport: "running", distanceKm: null, targetTimeSec: 6600 }],
    });
    expect(parsed.success).toBe(true);
    expect(raceInputSchema.safeParse({ title: "", sport: "running", raceDate: "2027-06-10" }).success).toBe(false);
  });
});
