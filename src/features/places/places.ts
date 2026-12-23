import type { Place, PlaceFilters, PlaceKind } from "./types";

const collator = new Intl.Collator("pl", { sensitivity: "base" });
const same = (a: string | null | undefined, b: string | null) =>
  a != null && b != null && a.toLocaleLowerCase("pl") === b.toLocaleLowerCase("pl");

export function filterPlaces(places: readonly Place[], filters: PlaceFilters): Place[] {
  const query = filters.query.trim().toLocaleLowerCase("pl");
  return places.filter((place) => {
    if (place.kind !== filters.kind) return false;
    if (filters.status !== "all" && place.status !== filters.status) return false;
    if (filters.country && place.countryCode !== filters.country) return false;
    if (filters.city && !same(place.city, filters.city)) return false;
    if (filters.cuisine && !same(place.cuisine, filters.cuisine)) return false;
    if (filters.style && !same(place.venueStyle, filters.style)) return false;
    if (query) {
      const haystack = [place.name, place.city, place.address, place.cuisine, place.venueStyle, place.notes]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pl");
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/** Planned first, then visited; alphabetical inside each group. */
export function sortPlaces(places: readonly Place[]): Place[] {
  return [...places].sort(
    (a, b) => (a.status === b.status ? 0 : a.status === "want" ? -1 : 1) || collator.compare(a.name, b.name),
  );
}

type TextField = "city" | "cuisine" | "venueStyle";

/** Distinct non-empty values of a text field (case-insensitive, first spelling wins), sorted. */
export function distinctValues(places: readonly Place[], field: TextField): string[] {
  const seen = new Map<string, string>();
  for (const place of places) {
    const value = place[field];
    if (value && !seen.has(value.toLocaleLowerCase("pl"))) seen.set(value.toLocaleLowerCase("pl"), value);
  }
  return [...seen.values()].sort(collator.compare);
}

export function distinctCountries(places: readonly Place[]): string[] {
  return [...new Set(places.map((p) => p.countryCode).filter((c): c is string => c != null))].sort();
}

export function countByKind(places: readonly Place[]): Record<PlaceKind, number> {
  const counts: Record<PlaceKind, number> = { country: 0, city: 0, restaurant: 0, attraction: 0 };
  for (const place of places) counts[place.kind] += 1;
  return counts;
}

/** Places that can be drawn as a pin. */
export const withCoordinates = (places: readonly Place[]) =>
  places.filter((p): p is Place & { lat: number; lng: number } => p.lat != null && p.lng != null);

/** Country state per ISO code for the world map: visited beats want. */
export function countryStates(places: readonly Place[]): Map<string, "want" | "visited"> {
  const states = new Map<string, "want" | "visited">();
  for (const place of places) {
    if (place.kind !== "country" || !place.countryCode) continue;
    if (place.status === "visited" || !states.has(place.countryCode)) states.set(place.countryCode, place.status);
  }
  return states;
}

/** Maps an OSM amenity type to a style preset key (restaurants, cafés, bars...). */
export function styleKeyFromOsm(osmType: string | null): string | null {
  switch (osmType) {
    case "restaurant":
    case "cafe":
    case "bar":
    case "pub":
    case "fast_food":
    case "bakery":
    case "ice_cream":
      return osmType;
    case "biergarten":
      return "pub";
    case "food_court":
      return "fast_food";
    default:
      return null;
  }
}

export const STYLE_KEYS = ["restaurant", "bar", "breakfast", "cafe", "pub", "fast_food", "bakery", "street_food", "ice_cream"] as const;
export const CUISINE_KEYS = ["polish", "italian", "japanese", "chinese", "indian", "thai", "vietnamese", "mexican", "french", "greek", "turkish", "burger", "pizza", "vegan", "seafood"] as const;
