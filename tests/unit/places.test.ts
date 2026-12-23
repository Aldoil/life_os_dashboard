import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { ATLAS_NAME_TO_ISO, ISO_COUNTRY_CODES } from "@/features/places/country-data";
import { atlasIso, countryName, countryOptions, findCountryCode } from "@/features/places/countries";
import { buildDemoPlaces } from "@/features/places/demo-data";
import {
  countByKind,
  countryStates,
  distinctValues,
  filterPlaces,
  sortPlaces,
  styleKeyFromOsm,
  withCoordinates,
} from "@/features/places/places";
import { mapPlaceRow } from "@/features/places/read-places";
import { placeInputSchema, placePatchSchema, searchRequestSchema } from "@/features/places/schemas";
import type { Place, PlaceFilters } from "@/features/places/types";
import { mapHit, throttled } from "@/lib/geocode/nominatim";

const BASE: PlaceFilters = { kind: "restaurant", status: "all", country: null, city: null, cuisine: null, style: null, query: "" };
const places = buildDemoPlaces();

describe("places filtering", () => {
  it("filters one kind with status, city, cuisine, style and text", () => {
    expect(filterPlaces(places, BASE).map((p) => p.id)).toEqual(["demo-7", "demo-8", "demo-9", "demo-10"]);
    expect(filterPlaces(places, { ...BASE, status: "visited" }).map((p) => p.id)).toEqual(["demo-8"]);
    expect(filterPlaces(places, { ...BASE, city: "poznań" }).map((p) => p.id)).toEqual(["demo-7", "demo-8"]);
    expect(filterPlaces(places, { ...BASE, cuisine: "Japońska" }).map((p) => p.id)).toEqual(["demo-9"]);
    expect(filterPlaces(places, { ...BASE, style: "kawiarnia" }).map((p) => p.id)).toEqual(["demo-10"]);
    expect(filterPlaces(places, { ...BASE, query: "ramen" }).map((p) => p.id)).toEqual(["demo-9"]);
    expect(filterPlaces(places, { ...BASE, country: "DE" })).toEqual([]);
    expect(filterPlaces(places, { ...BASE, kind: "country" })).toHaveLength(4);
  });

  it("sorts planned before visited, then by name; counts kinds; lists distinct values", () => {
    const sorted = sortPlaces(filterPlaces(places, { ...BASE, kind: "country" }));
    expect(sorted.map((p) => p.countryCode)).toEqual(["JP", "PT", "PL", "IT"]);
    expect(countByKind(places)).toEqual({ country: 4, city: 2, restaurant: 4, attraction: 1 });
    expect(distinctValues(places, "city")).toEqual(["Kioto", "Kraków", "Lizbona", "Poznań", "Warszawa"]);
  });

  it("keeps only places with coordinates for the map and resolves country states", () => {
    expect(withCoordinates(places).every((p) => p.lat != null && p.lng != null)).toBe(true);
    expect(withCoordinates(places.filter((p) => p.kind === "country"))).toEqual([]);
    const states = countryStates(places);
    expect(states.get("IT")).toBe("visited");
    expect(states.get("JP")).toBe("want");
    expect(states.has("DE")).toBe(false);
  });

  it("maps OSM types to style presets", () => {
    expect(styleKeyFromOsm("cafe")).toBe("cafe");
    expect(styleKeyFromOsm("biergarten")).toBe("pub");
    expect(styleKeyFromOsm("museum")).toBeNull();
    expect(styleKeyFromOsm(null)).toBeNull();
  });

  it("treats half-set coordinates from the database as unknown", () => {
    const p = mapPlaceRow({ id: "1", kind: "city", name: "X", lat: 10, lng: null, status: "want", created_at: "2026-12-01T00:00:00Z" });
    expect(p.lat).toBeNull();
    expect(p.lng).toBeNull();
    expect(mapPlaceRow({ id: "1", kind: "weird", name: "X", created_at: "x" }).kind).toBe("attraction");
  });
});

describe("countries", () => {
  it("resolves typed names (Polish, English, code) and lists sorted localized options", () => {
    expect(findCountryCode("Polska", "pl")).toBe("PL");
    expect(findCountryCode("japonia", "pl")).toBe("JP");
    expect(findCountryCode("Germany", "pl")).toBe("DE");
    expect(findCountryCode("fr", "pl")).toBe("FR");
    expect(findCountryCode("Nibylandia", "pl")).toBeNull();
    expect(findCountryCode("", "pl")).toBeNull();
    expect(countryName("DE", "pl")).toBe("Niemcy");
    const options = countryOptions("pl");
    expect(options.length).toBe(ISO_COUNTRY_CODES.length);
    expect(options.find((o) => o.code === "PL")?.name).toBe("Polska");
  });

  it("maps every atlas outline to a valid ISO code", () => {
    for (const [name, code] of Object.entries(ATLAS_NAME_TO_ISO)) expect(ISO_COUNTRY_CODES, name).toContain(code);
    expect(atlasIso("United States of America")).toBe("US");
    expect(atlasIso("Poland")).toBe("PL");
    expect(atlasIso("Atlantis")).toBeNull();
  });
});

describe("place schemas", () => {
  it("requires kind and name; countries need a valid code; coordinates come in pairs", () => {
    expect(placeInputSchema.safeParse({ kind: "restaurant" }).success).toBe(false);
    expect(placeInputSchema.safeParse({ kind: "country", name: "Polska" }).success).toBe(false);
    expect(placeInputSchema.parse({ kind: "country", name: "Polska", countryCode: "pl" }).countryCode).toBe("PL");
    expect(placeInputSchema.safeParse({ kind: "country", name: "X", countryCode: "ZZ" }).success).toBe(false);
    expect(placeInputSchema.safeParse({ kind: "city", name: "X", lat: 10 }).success).toBe(false);
    expect(placeInputSchema.safeParse({ kind: "city", name: "X", lat: 91, lng: 0 }).success).toBe(false);
    const ok = placeInputSchema.parse({ kind: "restaurant", name: " Pizza ", city: "", lat: 52.4, lng: 16.9, cuisine: " włoska " });
    expect(ok).toMatchObject({ name: "Pizza", city: null, cuisine: "włoska", status: "want", countryCode: null });
    expect(placeInputSchema.safeParse({ kind: "bank", name: "X" }).success).toBe(false);
  });

  it("patch: undefined unchanged, empty clears, coordinates paired, nothing rejected", () => {
    expect(placePatchSchema.safeParse({}).success).toBe(false);
    expect(placePatchSchema.safeParse({ lat: 1 }).success).toBe(false);
    expect(placePatchSchema.safeParse({ lat: 1, lng: null }).success).toBe(false);
    expect(placePatchSchema.parse({ lat: null, lng: null, city: "" })).toMatchObject({ lat: null, lng: null, city: null });
    expect(placePatchSchema.parse({ status: "visited", visitedOn: "2026-12-24" }).city).toBeUndefined();
  });

  it("search request needs 3+ characters", () => {
    expect(searchRequestSchema.safeParse({ q: "ab" }).success).toBe(false);
    expect(searchRequestSchema.parse({ q: "pizza Poznań" }).lang).toBe("en");
  });
});

describe("Nominatim mapping and throttling", () => {
  it("maps a synthetic hit and drops invalid ones", () => {
    const r = mapHit({
      lat: "52.4082",
      lon: "16.9335",
      name: "Pizzeria Test",
      display_name: "Pizzeria Test, Stary Rynek, Poznań, Polska",
      type: "restaurant",
      address: { road: "Stary Rynek", house_number: "5", city: "Poznań", country_code: "pl" },
      extratags: { cuisine: "italian;pizza" },
    });
    expect(r).toEqual({
      name: "Pizzeria Test",
      city: "Poznań",
      countryCode: "PL",
      address: "Stary Rynek 5",
      lat: 52.4082,
      lng: 16.9335,
      cuisine: "italian",
      osmType: "restaurant",
    });
    expect(mapHit({ lat: "abc", lon: "1", name: "x" })).toBeNull();
    expect(mapHit({ lat: "95", lon: "1", name: "x" })).toBeNull();
    expect(mapHit("nope")).toBeNull();
  });

  afterEach(() => vi.useRealTimers());

  it("serialises calls with at least ~1.1 s between starts", async () => {
    const starts: number[] = [];
    const t0 = Date.now();
    await Promise.all([1, 2, 3].map(() => throttled(async () => void starts.push(Date.now() - t0))));
    expect(starts).toHaveLength(3);
    expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(1000);
    expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(1000);
  }, 10_000);
});

export type { Place };
