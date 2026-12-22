import "server-only";

import { fetchPoznanGiosAirQuality } from "@/lib/integrations/gios/fetch-air-quality";
import { fetchOpenMeteoBundle } from "@/lib/integrations/open-meteo/fetch-weather";
import { mapOpenMeteoToSnapshot } from "./map-open-meteo";
import {
  DEFAULT_WEATHER_LOCATION_ID,
  resolveWeatherLocation,
  type WeatherLocationId,
} from "./locations";
import type { WeatherResponseMeta, WeatherSnapshot } from "./types";

export type WeatherSnapshotResult =
  | { ok: true; data: WeatherSnapshot; meta: WeatherResponseMeta }
  | { ok: false; error: "unknown_location" | "upstream_unavailable" };

export async function getWeatherSnapshot(
  locationId: string | null | undefined = DEFAULT_WEATHER_LOCATION_ID,
): Promise<WeatherSnapshotResult> {
  const location = resolveWeatherLocation(locationId);
  if (!location) {
    return { ok: false, error: "unknown_location" };
  }

  try {
    const [bundle, gios] = await Promise.all([
      fetchOpenMeteoBundle(location),
      location.id === "poznan"
        ? fetchPoznanGiosAirQuality().catch(() => null)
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
      status,
      coverage: {
        hourlyHours: data.hourly.length,
        dailyDays: data.daily.length,
        airQuality: airOk,
      },
    };

    return { ok: true, data, meta };
  } catch {
    return { ok: false, error: "upstream_unavailable" };
  }
}

export type { WeatherLocationId };