import "server-only";

import { fetchNearestGiosAirQuality } from "@/lib/integrations/gios/fetch-air-quality";
import { fetchOpenMeteoBundle } from "@/lib/integrations/open-meteo/fetch-weather";
import { mapOpenMeteoToSnapshot } from "./map-open-meteo";
import {
  defaultWeatherLocation,
  type WeatherLocation,
} from "./locations";
import type { WeatherResponseMeta, WeatherSnapshot } from "./types";

export type WeatherSnapshotResult =
  | { ok: true; data: WeatherSnapshot; meta: WeatherResponseMeta }
  | { ok: false; error: "upstream_unavailable" };

export async function getWeatherSnapshot(
  location: WeatherLocation = defaultWeatherLocation(),
): Promise<WeatherSnapshotResult> {
  try {
    const [bundle, gios] = await Promise.all([
      fetchOpenMeteoBundle(location),
      location.countryCode === "PL" || location.countryCode == null
        ? fetchNearestGiosAirQuality(
            location.latitude,
            location.longitude,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    const data = mapOpenMeteoToSnapshot(location, bundle);

    if (gios && (gios.pm25 != null || gios.pm10 != null)) {
      data.airQuality = {
        scale: null,
        index: gios.index,
        pm25: gios.pm25,
        pm10: gios.pm10,
        observedAt: gios.observedAt,
        dataKind: "measurement",
        stationName: gios.stationName,
        stationDistanceKm: gios.stationDistanceKm,
        category: gios.category,
      };
    }

    const hasCurrent = data.current.temperatureC != null;
    const airOk =
      data.airQuality.index != null ||
      data.airQuality.pm25 != null ||
      data.airQuality.pm10 != null;
    const status =
      !hasCurrent ? "missing" : !airOk ? "partial" : ("fresh" as const);

    const meta: WeatherResponseMeta = {
      asOf: bundle.fetchedAt,
      source: "Open-Meteo",
      airQualitySource: !airOk
        ? null
        : data.airQuality.dataKind === "measurement"
          ? "GIOŚ · Państwowy Monitoring Środowiska"
          : "Open-Meteo · CAMS (model)",
      roadConditionsSource:
        data.roadConditions.condition === "unknown"
          ? null
          : data.roadConditions.source,
      status,
      coverage: {
        hourlyHours: data.hourly.length,
        dailyDays: data.daily.length,
        airQuality: airOk,
        roadConditions: data.roadConditions.condition !== "unknown",
      },
    };

    return { ok: true, data, meta };
  } catch {
    return { ok: false, error: "upstream_unavailable" };
  }
}