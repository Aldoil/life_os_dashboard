import { z } from "zod";

export const weatherLocationSchema = z.object({
  source: z.enum(["manual", "geolocation"]),
  label: z.string().trim().min(1).max(120),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  timezone: z.string().trim().min(1).max(80),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .transform((value) => value.toUpperCase())
    .nullable(),
});

export type WeatherLocationPreference = z.infer<typeof weatherLocationSchema>;

export const WEATHER_LOCATION_COOKIE = "life_os_weather_location";
export const WEATHER_LOCATION_STORAGE_KEY = "life_os.weatherLocation.v1";

export const DEFAULT_WEATHER_LOCATION: WeatherLocationPreference = {
  source: "manual",
  label: "Poznań",
  latitude: 52.4064,
  longitude: 16.9252,
  timezone: "Europe/Warsaw",
  countryCode: "PL",
};

export function parseWeatherLocationRow(row: {
  weather_location_source: string;
  weather_location_label: string;
  weather_latitude: number | string;
  weather_longitude: number | string;
  weather_timezone: string;
  weather_country_code: string | null;
}): WeatherLocationPreference {
  return weatherLocationSchema.parse({
    source: row.weather_location_source,
    label: row.weather_location_label,
    latitude: Number(row.weather_latitude),
    longitude: Number(row.weather_longitude),
    timezone: row.weather_timezone,
    countryCode: row.weather_country_code,
  });
}

export function serializeWeatherLocation(
  location: WeatherLocationPreference,
): string {
  return encodeURIComponent(JSON.stringify(weatherLocationSchema.parse(location)));
}

export function parseSerializedWeatherLocation(
  value: string | null | undefined,
): WeatherLocationPreference | null {
  if (!value) return null;
  try {
    return weatherLocationSchema.parse(JSON.parse(decodeURIComponent(value)));
  } catch {
    return null;
  }
}
