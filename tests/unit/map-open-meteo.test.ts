import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mapOpenMeteoToSnapshot } from "@/features/weather/map-open-meteo";
import {
  openMeteoAirQualitySchema,
  openMeteoForecastSchema,
} from "@/lib/integrations/open-meteo/schemas";

const location = {
  id: "poznan" as const,
  source: "manual" as const,
  label: "Poznań",
  latitude: 52.4064,
  longitude: 16.9252,
  timezone: "Europe/Warsaw",
  countryCode: "PL",
};

describe("mapOpenMeteoToSnapshot", () => {
  it("maps current, hourly and daily without coercing missing values to zero", () => {
    const forecast = openMeteoForecastSchema.parse(
      JSON.parse(
        readFileSync("tests/fixtures/open-meteo-forecast-minimal.json", "utf8"),
      ),
    );

    const snapshot = mapOpenMeteoToSnapshot(location, {
      forecast,
      airQuality: null,
      roadForecast: null,
      fetchedAt: "2026-12-22T12:00:00.000Z",
    });

    expect(snapshot.current.temperatureC).toBe(4.2);
    expect(snapshot.hourly).toHaveLength(2);
    expect(snapshot.daily).toHaveLength(2);
    expect(snapshot.airQuality.index).toBeNull();
  });

  it("picks latest European AQI when present", () => {
    const forecast = openMeteoForecastSchema.parse(
      JSON.parse(
        readFileSync("tests/fixtures/open-meteo-forecast-minimal.json", "utf8"),
      ),
    );
    const air = openMeteoAirQualitySchema.parse({
      latitude: 52.41,
      longitude: 16.91,
      timezone: "Europe/Warsaw",
      hourly: {
        time: ["2026-12-22T11:00", "2026-12-22T12:00"],
        european_aqi: [40, 55],
        pm2_5: [12, 18],
        pm10: [20, 25],
      },
    });

    const snapshot = mapOpenMeteoToSnapshot(location, {
      forecast,
      airQuality: air,
      roadForecast: null,
      fetchedAt: "2026-12-22T12:00:00.000Z",
    });

    expect(snapshot.airQuality.index).toBe(55);
    expect(snapshot.airQuality.scale).toBe("european_aqi");
    expect(snapshot.airQuality.dataKind).toBe("model");
  });
});