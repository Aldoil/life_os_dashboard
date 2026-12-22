import "server-only";

import { geocodingResponseSchema } from "./geocoding-schema";
import { rankPolandFirst } from "./rank-results";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FETCH_TIMEOUT_MS = 8_000;

export type GeocodingResult = {
  id: number;
  name: string;
  region: string | null;
  country: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
};

/** Polish cities first, then the rest of the world (single owner is in Poland). */
export async function searchOpenMeteoLocations(
  query: string,
  language: "pl" | "en",
): Promise<GeocodingResult[]> {
  const [polish, global] = await Promise.all([
    fetchLocations(query, language, "PL"),
    // The global lookup is best-effort: Polish results alone are still useful.
    fetchLocations(query, language, null).catch(() => []),
  ]);
  return rankPolandFirst(polish, global);
}

async function fetchLocations(
  query: string,
  language: "pl" | "en",
  countryCode: string | null,
): Promise<GeocodingResult[]> {
  const params = new URLSearchParams({
    name: query,
    count: "8",
    language,
    format: "json",
  });
  if (countryCode) params.set("countryCode", countryCode);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(`${GEOCODING_URL}?${params}`, {
      signal: controller.signal,
      next: { revalidate: 3_600 },
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`Open-Meteo geocoding HTTP ${response.status}`);
    }
    const parsed = geocodingResponseSchema.parse(await response.json());
    return (parsed.results ?? []).map((result) => ({
      id: result.id,
      name: result.name,
      region: result.admin1 ?? null,
      country: result.country ?? null,
      countryCode: result.country_code.toUpperCase(),
      latitude: result.latitude,
      longitude: result.longitude,
      timezone: result.timezone,
    }));
  } finally {
    clearTimeout(timer);
  }
}
