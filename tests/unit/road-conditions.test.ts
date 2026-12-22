import { describe, expect, it } from "vitest";
import {
  classifyRoadConditions,
  mapRoadConditions,
} from "@/features/weather/road-conditions";
import { openMeteoRoadForecastSchema } from "@/lib/integrations/open-meteo/schemas";

const calm = {
  surfaceTemperatureC: 5,
  precipitationType: 1,
  precipitationMm: 0,
  snowfallCm: 0,
  windGustKmh: 20,
};

describe("road condition forecast", () => {
  it("parses ECMWF road fields without coercing null to zero", () => {
    const parsed = openMeteoRoadForecastSchema.parse({
      latitude: 52.5,
      longitude: 17,
      timezone: "Europe/Warsaw",
      hourly: {
        time: ["2026-12-22T15:00"],
        surface_temperature: [null],
        precipitation_type: [3],
        precipitation: [0.2],
        snowfall: [0],
        wind_gusts_10m: [12],
      },
    });

    expect(parsed.hourly?.surface_temperature?.[0]).toBeNull();
  });

  it("flags active freezing precipitation as high risk", () => {
    expect(
      classifyRoadConditions({
        ...calm,
        precipitationType: 3,
        precipitationMm: 0.2,
      }),
    ).toEqual({ condition: "freezingPrecipitation", riskLevel: "high" });
  });

  it("does not flag a precipitation type when the amount is zero", () => {
    expect(
      classifyRoadConditions({
        ...calm,
        precipitationType: 3,
        precipitationMm: 0,
      }),
    ).toEqual({ condition: "noElevatedRisk", riskLevel: "low" });
  });

  it("classifies snow, possible icing, strong gusts and wet conditions", () => {
    expect(
      classifyRoadConditions({
        ...calm,
        precipitationType: 5,
        precipitationMm: 0.3,
        snowfallCm: 1.2,
      }),
    ).toEqual({ condition: "snow", riskLevel: "high" });
    expect(
      classifyRoadConditions({
        ...calm,
        surfaceTemperatureC: 0.2,
        precipitationMm: 0.1,
      }),
    ).toEqual({ condition: "icingPossible", riskLevel: "caution" });
    expect(
      classifyRoadConditions({ ...calm, windGustKmh: 55 }),
    ).toEqual({ condition: "strongGusts", riskLevel: "caution" });
    expect(
      classifyRoadConditions({ ...calm, precipitationMm: 0.1 }),
    ).toEqual({ condition: "wet", riskLevel: "caution" });
  });

  it("returns unknown when the road forecast has no usable fields", () => {
    expect(
      classifyRoadConditions({
        surfaceTemperatureC: null,
        precipitationType: null,
        precipitationMm: null,
        snowfallCm: null,
        windGustKmh: null,
      }),
    ).toEqual({ condition: "unknown", riskLevel: "unknown" });
    expect(
      mapRoadConditions(null, "2026-12-22T14:15:00.000Z").condition,
    ).toBe("unknown");
  });

  it("selects the nearest current local forecast hour", () => {
    const forecast = openMeteoRoadForecastSchema.parse({
      latitude: 52.5,
      longitude: 17,
      timezone: "Europe/Warsaw",
      hourly: {
        time: ["2026-12-22T14:00", "2026-12-22T15:00"],
        surface_temperature: [4, 3],
        precipitation_type: [1, 1],
        precipitation: [0, 0.1],
        snowfall: [0, 0],
        wind_gusts_10m: [10, 12],
      },
    });

    const result = mapRoadConditions(
      forecast,
      "2026-12-22T14:15:00.000Z",
    );

    expect(result.forecastAt).toBe("2026-12-22T15:00");
    expect(result.condition).toBe("wet");
  });
});
