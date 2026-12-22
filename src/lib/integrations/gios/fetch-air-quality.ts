import "server-only";

import {
  giosAqIndexResponseSchema,
  giosDataResponseSchema,
  giosSensorListResponseSchema,
  giosStationListResponseSchema,
  type GiosMeasurement,
} from "./schemas";
import {
  findNearbyGiosStations,
  type GiosStation,
} from "./station-selection";

const GIOS_API = "https://api.gios.gov.pl/pjp-api/v1/rest";
const FETCH_TIMEOUT_MS = 10_000;
const STATION_CACHE_SECONDS = 24 * 60 * 60;
const MAX_STATION_DISTANCE_KM = 50;

export type GiosAirQuality = {
  stationName: string;
  stationCode: string;
  stationDistanceKm: number;
  observedAt: string | null;
  pm10: number | null;
  pm25: number | null;
  index: number | null;
  category: string | null;
  source: "GIOŚ";
  isVerifiedMeasurement: true;
};

async function fetchJson(url: string, revalidate?: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      ...(revalidate == null
        ? { cache: "no-store" as const }
        : { next: { revalidate } }),
      headers: { Accept: "application/ld+json, application/json" },
    });
    if (!response.ok) {
      throw new Error(`GIOŚ HTTP ${response.status}`);
    }
    return response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchStations(): Promise<GiosStation[]> {
  const json = await fetchJson(
    `${GIOS_API}/station/findAll?size=500`,
    STATION_CACHE_SECONDS,
  );
  const stations =
    giosStationListResponseSchema.parse(json)["Lista stacji pomiarowych"];
  return stations.map((station) => ({
    id: station["Identyfikator stacji"],
    code: station["Kod stacji"],
    name: station["Nazwa stacji"],
    latitude: station["WGS84 φ N"],
    longitude: station["WGS84 λ E"],
  }));
}

async function fetchPmSensorIds(stationId: number): Promise<{
  pm10: number | null;
  pm25: number | null;
}> {
  const json = await fetchJson(
    `${GIOS_API}/station/sensors/${stationId}?size=100`,
    STATION_CACHE_SECONDS,
  );
  const sensors =
    giosSensorListResponseSchema.parse(json)[
      "Lista stanowisk pomiarowych dla podanej stacji"
    ];
  return {
    pm10:
      sensors.find((sensor) => sensor["Wskaźnik - kod"] === "PM10")?.[
        "Identyfikator stanowiska"
      ] ?? null,
    pm25:
      sensors.find((sensor) => sensor["Wskaźnik - kod"] === "PM2.5")?.[
        "Identyfikator stanowiska"
      ] ?? null,
  };
}

async function fetchSensor(sensorId: number): Promise<GiosMeasurement[]> {
  const json = await fetchJson(`${GIOS_API}/data/getData/${sensorId}`);
  return giosDataResponseSchema.parse(json)["Lista danych pomiarowych"];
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

async function fetchOfficialIndex(stationId: number): Promise<{
  index: number | null;
  category: string | null;
}> {
  const json = await fetchJson(`${GIOS_API}/aqindex/getIndex/${stationId}`);
  const parsed = giosAqIndexResponseSchema.parse(json).AqIndex;
  return {
    index: parsed["Wartość indeksu"],
    category: parsed["Nazwa kategorii indeksu"],
  };
}

export async function fetchNearestGiosAirQuality(
  latitude: number,
  longitude: number,
): Promise<GiosAirQuality | null> {
  const stations = findNearbyGiosStations(
    await fetchStations(),
    latitude,
    longitude,
    MAX_STATION_DISTANCE_KM,
  );

  for (const station of stations) {
    const sensorIds = await fetchPmSensorIds(station.id).catch(() => null);
    if (!sensorIds || (sensorIds.pm10 == null && sensorIds.pm25 == null)) {
      continue;
    }

    const [pm10Values, pm25Values, officialIndex] = await Promise.all([
      sensorIds.pm10 == null
        ? Promise.resolve([])
        : fetchSensor(sensorIds.pm10).catch(() => []),
      sensorIds.pm25 == null
        ? Promise.resolve([])
        : fetchSensor(sensorIds.pm25).catch(() => []),
      fetchOfficialIndex(station.id).catch(() => ({
        index: null,
        category: null,
      })),
    ]);
    const pm10 = latestValue(pm10Values);
    const pm25 = latestValue(pm25Values);
    if (pm10.value == null && pm25.value == null) {
      continue;
    }

    return {
      stationName: station.name,
      stationCode: station.code,
      stationDistanceKm: station.distanceKm,
      observedAt: pm25.observedAt ?? pm10.observedAt,
      pm10: pm10.value,
      pm25: pm25.value,
      index: officialIndex.index,
      category: officialIndex.category,
      source: "GIOŚ",
      isVerifiedMeasurement: true,
    };
  }

  return null;
}
