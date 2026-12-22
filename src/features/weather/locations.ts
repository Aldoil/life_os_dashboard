import {
  DEFAULT_WEATHER_LOCATION,
  type WeatherLocationPreference,
} from "./location-schema";

export type WeatherLocation = WeatherLocationPreference & {
  /** Stable local identity for response/UI keys; not an upstream provider id. */
  id: string;
};

export const DEFAULT_WEATHER_LOCATION_ID = "poznan";

export function toWeatherLocation(
  preference: WeatherLocationPreference,
): WeatherLocation {
  return {
    ...preference,
    id:
      preference.source === "manual" &&
      preference.latitude === DEFAULT_WEATHER_LOCATION.latitude &&
      preference.longitude === DEFAULT_WEATHER_LOCATION.longitude
        ? DEFAULT_WEATHER_LOCATION_ID
        : `${preference.latitude.toFixed(4)},${preference.longitude.toFixed(4)}`,
  };
}

export function defaultWeatherLocation(): WeatherLocation {
  return toWeatherLocation(DEFAULT_WEATHER_LOCATION);
}