import type { OpenMeteoRoadForecast } from "@/lib/integrations/open-meteo/schemas";

export type RoadConditionCode =
  | "freezingPrecipitation"
  | "icingPossible"
  | "snow"
  | "strongGusts"
  | "wet"
  | "noElevatedRisk"
  | "unknown";

export type RoadRiskLevel = "low" | "caution" | "high" | "unknown";

export type RoadConditionsSnapshot = {
  forecastAt: string | null;
  surfaceTemperatureC: number | null;
  precipitationType: number | null;
  precipitationMm: number | null;
  snowfallCm: number | null;
  windGustKmh: number | null;
  condition: RoadConditionCode;
  riskLevel: RoadRiskLevel;
  source: "Open-Meteo · ECMWF";
  dataKind: "model";
};

type RoadInputs = Omit<
  RoadConditionsSnapshot,
  "forecastAt" | "condition" | "riskLevel" | "source" | "dataKind"
>;

const FREEZING_PRECIPITATION_TYPES = new Set([3, 12]);
const SNOW_PRECIPITATION_TYPES = new Set([5, 6, 7, 8]);

export function classifyRoadConditions(inputs: RoadInputs): {
  condition: RoadConditionCode;
  riskLevel: RoadRiskLevel;
} {
  const {
    surfaceTemperatureC,
    precipitationType,
    precipitationMm,
    snowfallCm,
    windGustKmh,
  } = inputs;
  const hasPrecipitation = (precipitationMm ?? 0) > 0;
  const hasSnowfall = (snowfallCm ?? 0) > 0;

  if (
    surfaceTemperatureC == null &&
    precipitationType == null &&
    precipitationMm == null &&
    snowfallCm == null &&
    windGustKmh == null
  ) {
    return { condition: "unknown", riskLevel: "unknown" };
  }
  if (
    precipitationType != null &&
    FREEZING_PRECIPITATION_TYPES.has(precipitationType) &&
    hasPrecipitation
  ) {
    return { condition: "freezingPrecipitation", riskLevel: "high" };
  }
  if (
    precipitationType != null &&
    SNOW_PRECIPITATION_TYPES.has(precipitationType) &&
    (hasPrecipitation || hasSnowfall)
  ) {
    return {
      condition: "snow",
      riskLevel: (snowfallCm ?? 0) >= 1 ? "high" : "caution",
    };
  }
  if (
    surfaceTemperatureC != null &&
    surfaceTemperatureC <= 0.5 &&
    hasPrecipitation
  ) {
    return { condition: "icingPossible", riskLevel: "caution" };
  }
  if ((windGustKmh ?? 0) >= 50) {
    return { condition: "strongGusts", riskLevel: "caution" };
  }
  if (hasPrecipitation) {
    return { condition: "wet", riskLevel: "caution" };
  }
  return { condition: "noElevatedRisk", riskLevel: "low" };
}

export function mapRoadConditions(
  forecast: OpenMeteoRoadForecast | null,
  fetchedAt: string,
): RoadConditionsSnapshot {
  const hourly = forecast?.hourly;
  if (!hourly?.time.length || !forecast) return emptyRoadConditions();

  const currentHour = localHourKey(fetchedAt, forecast.timezone);
  const index = hourly.time.findIndex((time) => time >= currentHour);
  if (index < 0) return emptyRoadConditions();

  const inputs: RoadInputs = {
    surfaceTemperatureC: hourly.surface_temperature?.[index] ?? null,
    precipitationType: hourly.precipitation_type?.[index] ?? null,
    precipitationMm: hourly.precipitation?.[index] ?? null,
    snowfallCm: hourly.snowfall?.[index] ?? null,
    windGustKmh: hourly.wind_gusts_10m?.[index] ?? null,
  };
  const classification = classifyRoadConditions(inputs);

  return {
    forecastAt: hourly.time[index] ?? null,
    ...inputs,
    ...classification,
    source: "Open-Meteo · ECMWF",
    dataKind: "model",
  };
}

function emptyRoadConditions(): RoadConditionsSnapshot {
  return {
    forecastAt: null,
    surfaceTemperatureC: null,
    precipitationType: null,
    precipitationMm: null,
    snowfallCm: null,
    windGustKmh: null,
    condition: "unknown",
    riskLevel: "unknown",
    source: "Open-Meteo · ECMWF",
    dataKind: "model",
  };
}

function localHourKey(iso: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:00`;
}
