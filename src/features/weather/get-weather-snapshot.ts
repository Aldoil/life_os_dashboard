import "server-only";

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
    const bundle = await fetchOpenMeteoBundle(location);
    const data = mapOpenMeteoToSnapshot(location, bundle);

    const hasCurrent = data.current.temperatureC != null;
    const airOk = data.airQuality.index != null;
    const status =
      !hasCurrent ? "missing" : !airOk ? "partial" : ("fresh" as const);

    const meta: WeatherResponseMeta = {
      asOf: bundle.fetchedAt,
      source: "open-meteo.com/forecast",
      airQualitySource: airOk ? "open-meteo.com/air-quality (CAMS model)" : null,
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