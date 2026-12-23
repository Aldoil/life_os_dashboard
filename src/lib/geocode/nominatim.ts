import "server-only";

import { z } from "zod";
import type { GeoResult } from "@/features/places/types";

/**
 * OpenStreetMap Nominatim search (https://nominatim.org/release-docs/latest/api/Search/).
 * Usage policy: identify the app, max 1 request/second, no search-as-you-type, cache-friendly.
 * We only search when the owner presses "Search"; calls are serialised with a >= 1.1 s gap.
 * The typed query leaves the app (sent to nominatim.openstreetmap.org); nothing else does.
 */

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const MIN_GAP_MS = 1100;
const TIMEOUT_MS = 6000;

let queue: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;

/** Runs `task` after previous ones, keeping at least MIN_GAP_MS between request starts. */
export function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCallAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCallAt = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

const hit = z.object({
  lat: z.string(),
  lon: z.string(),
  name: z.string().optional(),
  display_name: z.string().optional(),
  type: z.string().optional(),
  address: z.record(z.string(), z.string()).optional(),
  extratags: z.record(z.string(), z.string()).optional(),
});

const clip = (value: string | null | undefined, max: number) => {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
};

export function mapHit(raw: unknown): GeoResult | null {
  const parsed = hit.safeParse(raw);
  if (!parsed.success) return null;
  const h = parsed.data;
  const lat = Number(h.lat);
  const lng = Number(h.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const a = h.address ?? {};
  const display = h.display_name ?? "";
  const name = clip(h.name || display.split(",")[0], 160);
  if (!name) return null;
  const cc = a.country_code?.toUpperCase();
  return {
    name,
    city: clip(a.city ?? a.town ?? a.village ?? a.municipality ?? a.county, 120),
    countryCode: cc && /^[A-Z]{2}$/.test(cc) ? cc : null,
    address: clip([a.road, a.house_number].filter(Boolean).join(" ") || display, 300),
    lat,
    lng,
    cuisine: clip(h.extratags?.cuisine?.split(";")[0]?.replace(/_/g, " "), 60),
    osmType: clip(h.type, 40),
  };
}

export class GeocodeError extends Error {
  constructor(readonly code: "timeout" | "failed") {
    super(code);
  }
}

export async function searchPlaces(query: string, lang: "pl" | "en"): Promise<GeoResult[]> {
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    extratags: "1",
    limit: "6",
    "accept-language": lang,
  }).toString();
  return throttled(async () => {
    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
        headers: { "User-Agent": "LifeOS-PersonalDashboard/1.0 (owner place search)", Accept: "application/json" },
      });
    } catch (error) {
      throw new GeocodeError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "failed");
    }
    if (!response.ok) throw new GeocodeError("failed");
    const json: unknown = await response.json().catch(() => null);
    if (!Array.isArray(json)) throw new GeocodeError("failed");
    return json.map(mapHit).filter((r): r is GeoResult => r != null);
  });
}
