import type { RoadConditionsSnapshot } from "./road-conditions";

export type MetricStatus = "fresh" | "stale" | "missing" | "partial";

export type WeatherCurrent = {
  observedAt: string | null;
  temperatureC: number | null;
  feelsLikeC: number | null;
  humidityPct: number | null;
  weatherCode: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  windGustKmh: number | null;
  precipitationMm: number | null;
};

export type WeatherHourlyPoint = {
  time: string;
  temperatureC: number | null;
  precipitationProbabilityPct: number | null;
  weatherCode: number | null;
};

export type WeatherDailyPoint = {
  date: string;
  weatherCode: number | null;
  tempMaxC: number | null;
  tempMinC: number | null;
  sunrise: string | null;
  sunset: string | null;
  uvIndexMax: number | null;
};

export type AirQualitySnapshot = {
  scale: "european_aqi" | "us_aqi" | null;
  index: number | null;
  pm25: number | null;
  pm10: number | null;
  observedAt: string | null;
  dataKind: "measurement" | "model";
  stationName: string | null;
  stationDistanceKm: number | null;
  category: string | null;
};

export type WeatherSnapshot = {
  locationId: string;
  locationLabel: string;
  timezone: string;
  current: WeatherCurrent;
  hourly: WeatherHourlyPoint[];
  daily: WeatherDailyPoint[];
  airQuality: AirQualitySnapshot;
  roadConditions: RoadConditionsSnapshot;
};

export type WeatherResponseMeta = {
  asOf: string;
  source: string;
  airQualitySource: string | null;
  roadConditionsSource: string | null;
  status: MetricStatus;
  coverage: {
    hourlyHours: number;
    dailyDays: number;
    airQuality: boolean;
    roadConditions: boolean;
  };
};