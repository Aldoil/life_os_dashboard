import { describe, expect, it } from "vitest";
import {
  parseSerializedWeatherLocation,
  serializeWeatherLocation,
  weatherLocationSchema,
} from "@/features/weather/location-schema";

const gdansk = {
  source: "manual" as const,
  label: "Gdańsk",
  latitude: 54.352,
  longitude: 18.6466,
  timezone: "Europe/Warsaw",
  countryCode: "pl",
};

describe("weather location preferences", () => {
  it("validates coordinates and normalizes the country code", () => {
    expect(weatherLocationSchema.parse(gdansk).countryCode).toBe("PL");
    expect(() =>
      weatherLocationSchema.parse({ ...gdansk, latitude: 91 }),
    ).toThrow();
  });

  it("round-trips a valid preview cookie", () => {
    const serialized = serializeWeatherLocation(gdansk);
    expect(parseSerializedWeatherLocation(serialized)).toEqual({
      ...gdansk,
      countryCode: "PL",
    });
  });

  it("rejects malformed or tampered preview cookies", () => {
    expect(parseSerializedWeatherLocation("%7Bbad-json")).toBeNull();
    expect(
      parseSerializedWeatherLocation(
        encodeURIComponent(JSON.stringify({ ...gdansk, longitude: 181 })),
      ),
    ).toBeNull();
  });
});
