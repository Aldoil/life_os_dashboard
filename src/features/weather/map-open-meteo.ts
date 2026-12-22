import type { OpenMeteoBundle } from "@/lib/integrations/open-meteo/fetch-weather";
import type { WeatherLocation } from "./locations";
import { mapRoadConditions } from "./road-conditions";
import type {
  AirQualitySnapshot,
  WeatherCurrent,
  WeatherDailyPoint,
  WeatherHourlyPoint,
  WeatherSnapshot,
} from "./types";

const MAX_HOURLY = 48;

function latestAirQualityIndex(
  bundle: OpenMeteoBundle,
): AirQualitySnapshot {
  const hourly = bundle.airQuality?.hourly;
  if (!hourly?.time?.length) {
    return {
      scale: null,
      index: null,
      pm25: null,
      pm10: null,
      observedAt: null,
      dataKind: "model",
      stationName: null,
      stationDistanceKm: null,
      category: null,
    };
  }

  const last = hourly.time.length - 1;
  const eu = hourly.european_aqi?.[last] ?? null;
  const us = hourly.us_aqi?.[last] ?? null;
  const scale =
    eu != null ? ("european_aqi" as const) : us != null ? ("us_aqi" as const) : null;
  const index = scale === "european_aqi" ? eu : scale === "us_aqi" ? us : null;

  return {
    scale,
    index,
    pm25: hourly.pm2_5?.[last] ?? null,
    pm10: hourly.pm10?.[last] ?? null,
    observedAt: hourly.time[last] ?? null,
    dataKind: "model",
    stationName: null,
    stationDistanceKm: null,
    category: null,
  };
}

export function mapOpenMeteoToSnapshot(
  location: WeatherLocation,
  bundle: OpenMeteoBundle,
): WeatherSnapshot {
  const c = bundle.forecast.current;
  const current: WeatherCurrent = {
    observedAt: c?.time ?? null,
    temperatureC: c?.temperature_2m ?? null,
    feelsLikeC: c?.apparent_temperature ?? null,
    humidityPct: c?.relative_humidity_2m ?? null,
    weatherCode: c?.weather_code ?? null,
    windSpeedKmh: c?.wind_speed_10m ?? null,
    windDirectionDeg: c?.wind_direction_10m ?? null,
    windGustKmh: c?.wind_gusts_10m ?? null,
    precipitationMm: c?.precipitation ?? null,
  };

  const hourly: WeatherHourlyPoint[] = [];
  const ht = bundle.forecast.hourly?.time ?? [];
  const limit = Math.min(ht.length, MAX_HOURLY);
  for (let i = 0; i < limit; i++) {
    hourly.push({
      time: ht[i]!,
      temperatureC: bundle.forecast.hourly?.temperature_2m?.[i] ?? null,
      precipitationProbabilityPct:
        bundle.forecast.hourly?.precipitation_probability?.[i] ?? null,
      weatherCode: bundle.forecast.hourly?.weather_code?.[i] ?? null,
    });
  }

  const daily: WeatherDailyPoint[] = [];
  const dt = bundle.forecast.daily?.time ?? [];
  for (let i = 0; i < dt.length; i++) {
    daily.push({
      date: dt[i]!,
      weatherCode: bundle.forecast.daily?.weather_code?.[i] ?? null,
      tempMaxC: bundle.forecast.daily?.temperature_2m_max?.[i] ?? null,
      tempMinC: bundle.forecast.daily?.temperature_2m_min?.[i] ?? null,
      sunrise: bundle.forecast.daily?.sunrise?.[i] ?? null,
      sunset: bundle.forecast.daily?.sunset?.[i] ?? null,
      uvIndexMax: bundle.forecast.daily?.uv_index_max?.[i] ?? null,
    });
  }

  return {
    locationId: location.id,
    locationLabel: location.label,
    timezone: bundle.forecast.timezone,
    current,
    hourly,
    daily,
    airQuality: latestAirQualityIndex(bundle),
    roadConditions: mapRoadConditions(bundle.roadForecast, bundle.fetchedAt),
  };
}