/**
 * G2: verified default city (docs/modules/weather.md — Poznań). Additional
 * cities require geocoding discovery before expansion (no invented coords).
 */
export type WeatherLocationId = "poznan";

export type WeatherLocation = {
  id: WeatherLocationId;
  latitude: number;
  longitude: number;
  timezone: string;
};

export const DEFAULT_WEATHER_LOCATION_ID: WeatherLocationId = "poznan";

const LOCATIONS: Record<WeatherLocationId, WeatherLocation> = {
  poznan: {
    id: "poznan",
    latitude: 52.4064,
    longitude: 16.9252,
    timezone: "Europe/Warsaw",
  },
};

export function resolveWeatherLocation(
  locationId: string | null | undefined,
): WeatherLocation | null {
  if (!locationId || locationId === DEFAULT_WEATHER_LOCATION_ID) {
    return LOCATIONS.poznan;
  }
  return LOCATIONS[locationId as WeatherLocationId] ?? null;
}

export function listWeatherLocationIds(): WeatherLocationId[] {
  return Object.keys(LOCATIONS) as WeatherLocationId[];
}