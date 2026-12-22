import "server-only";

import {
  giosAqIndexResponseSchema,
  giosDataResponseSchema,
  type GiosMeasurement,
} from "./schemas";

const GIOS_BASE = "https://api.gios.gov.pl/pjp-api/v1/rest/data/getData";
const GIOS_INDEX_BASE = "https://api.gios.gov.pl/pjp-api/v1/rest/aqindex/getIndex";
const FETCH_TIMEOUT_MS = 10_000;

/**
 * Verified against the official GIOŚ v1 API on 2026-12-22.
 * Station: WpPoznDabrow — Poznań, ul. Dąbrowskiego 169.
 * Automatic one-hour PM10 and PM2.5 measurements.
 */
const POZNAN_DABROWSKIEGO = {
  stationId: 944,
  stationName: "Poznań, ul. Dąbrowskiego",
  stationCode: "WpPoznDabrow",
  pm10SensorId: 6085,
  pm25SensorId: 20176,
} as const;

export type GiosAirQuality = {
  stationName: string;
  stationCode: string;
  observedAt: string | null;
  pm10: number | null;
  pm25: number | null;
  index: number | null;
  category: string | null;
  source: "GIOŚ";
  isVerifiedMeasurement: true;
};

async function fetchSensor(sensorId: number): Promise<GiosMeasurement[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`${GIOS_BASE}/${sensorId}`, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/ld+json, application/json" },
    });
    if (!response.ok) {
      throw new Error(`GIOŚ HTTP ${response.status}`);
    }
    const json: unknown = await response.json();
    return giosDataResponseSchema.parse(json)["Lista danych pomiarowych"];
  } finally {
    clearTimeout(timer);
  }
}

function latestValue(
  values: GiosMeasurement[],
): { value: number | null; observedAt: string | null } {
  const latest = values.find((entry) => entry.Wartość != null);
  return {
    value: latest?.Wartość ?? null,
    observedAt: latest?.Data ?? null,
  };
}

async function fetchOfficialIndex(): Promise<{
  index: number | null;
  category: string | null;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(
      `${GIOS_INDEX_BASE}/${POZNAN_DABROWSKIEGO.stationId}`,
      {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/ld+json, application/json" },
      },
    );
    if (!response.ok) {
      throw new Error(`GIOŚ index HTTP ${response.status}`);
    }
    const json: unknown = await response.json();
    const parsed = giosAqIndexResponseSchema.parse(json).AqIndex;
    return {
      index: parsed["Wartość indeksu"],
      category: parsed["Nazwa kategorii indeksu"],
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPoznanGiosAirQuality(): Promise<GiosAirQuality> {
  const [pm10Values, pm25Values, officialIndex] = await Promise.all([
    fetchSensor(POZNAN_DABROWSKIEGO.pm10SensorId),
    fetchSensor(POZNAN_DABROWSKIEGO.pm25SensorId),
    fetchOfficialIndex().catch(() => ({ index: null, category: null })),
  ]);

  const pm10 = latestValue(pm10Values);
  const pm25 = latestValue(pm25Values);

  return {
    stationName: POZNAN_DABROWSKIEGO.stationName,
    stationCode: POZNAN_DABROWSKIEGO.stationCode,
    observedAt: pm25.observedAt ?? pm10.observedAt,
    pm10: pm10.value,
    pm25: pm25.value,
    index: officialIndex.index,
    category: officialIndex.category,
    source: "GIOŚ",
    isVerifiedMeasurement: true,
  };
}
