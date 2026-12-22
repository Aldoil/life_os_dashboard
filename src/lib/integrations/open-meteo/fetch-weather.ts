import "server-only";

import {
  openMeteoAirQualitySchema,
  openMeteoForecastSchema,
  openMeteoRoadForecastSchema,
  type OpenMeteoAirQuality,
  type OpenMeteoForecast,
  type OpenMeteoRoadForecast,
} from "./schemas";
import type { WeatherLocation } from "@/features/weather/locations";

const FORECAST_BASE = "https://api.open-meteo.com/v1/forecast";
const AIR_QUALITY_BASE = "https://air-quality-api.open-meteo.com/v1/air-quality";
const ECMWF_BASE = "https://api.open-meteo.com/v1/ecmwf";
const FETCH_TIMEOUT_MS = 12_000;

export type OpenMeteoBundle = {
  forecast: OpenMeteoForecast;
  airQuality: OpenMeteoAirQuality | null;
  roadForecast: OpenMeteoRoadForecast | null;
  fetchedAt: string;
};

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

function buildForecastUrl(location: WeatherLocation): string {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone,
    forecast_days: "7",
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
      "precipitation",
    ].join(","),
    hourly: ["temperature_2m", "precipitation_probability", "weather_code"].join(
      ",",
    ),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "uv_index_max",
    ].join(","),
  });
  return `${FORECAST_BASE}?${params}`;
}

function buildAirQualityUrl(location: WeatherLocation): string {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone,
    hourly: ["pm10", "pm2_5", "european_aqi", "us_aqi"].join(","),
    forecast_days: "2",
  });
  return `${AIR_QUALITY_BASE}?${params}`;
}

function buildRoadForecastUrl(location: WeatherLocation): string {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone,
    forecast_days: "2",
    hourly: [
      "surface_temperature",
      "precipitation_type",
      "precipitation",
      "snowfall",
      "wind_gusts_10m",
    ].join(","),
  });
  return `${ECMWF_BASE}?${params}`;
}

export async function fetchOpenMeteoBundle(
  location: WeatherLocation,
): Promise<OpenMeteoBundle> {
  const forecastUrl = buildForecastUrl(location);
  const airUrl = buildAirQualityUrl(location);
  const roadUrl = buildRoadForecastUrl(location);

  const [forecastRes, airRes, roadRes] = await Promise.all([
    fetchWithTimeout(forecastUrl),
    fetchWithTimeout(airUrl).catch(() => null),
    fetchWithTimeout(roadUrl).catch(() => null),
  ]);

  if (!forecastRes.ok) {
    throw new Error(`Open-Meteo forecast HTTP ${forecastRes.status}`);
  }

  const forecastJson: unknown = await forecastRes.json();
  const forecast = openMeteoForecastSchema.parse(forecastJson);

  let airQuality: OpenMeteoAirQuality | null = null;
  if (airRes && airRes.ok) {
    const airJson: unknown = await airRes.json();
    airQuality = openMeteoAirQualitySchema.parse(airJson);
  }

  let roadForecast: OpenMeteoRoadForecast | null = null;
  if (roadRes && roadRes.ok) {
    const roadJson: unknown = await roadRes.json();
    const parsed = openMeteoRoadForecastSchema.safeParse(roadJson);
    if (parsed.success) roadForecast = parsed.data;
  }

  return {
    forecast,
    airQuality,
    roadForecast,
    fetchedAt: new Date().toISOString(),
  };
}