import { describe, expect, it } from "vitest";
import { geocodingResponseSchema } from "@/lib/integrations/open-meteo/geocoding-schema";

describe("Open-Meteo geocoding schema", () => {
  it("accepts a documented location result", () => {
    const parsed = geocodingResponseSchema.parse({
      results: [
        {
          id: 3099434,
          name: "Gdańsk",
          latitude: 54.352,
          longitude: 18.6466,
          timezone: "Europe/Warsaw",
          country_code: "PL",
          country: "Polska",
          admin1: "Pomorskie",
        },
      ],
    });

    expect(parsed.results?.[0]?.name).toBe("Gdańsk");
  });

  it("does not invent missing required coordinates", () => {
    expect(() =>
      geocodingResponseSchema.parse({
        results: [{ id: 1, name: "Unknown" }],
      }),
    ).toThrow();
  });
});
