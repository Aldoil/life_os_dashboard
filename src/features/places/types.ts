export const PLACE_KINDS = ["country", "city", "restaurant", "attraction"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];
export const PLACE_STATUSES = ["want", "visited"] as const;
export type PlaceStatus = (typeof PLACE_STATUSES)[number];

export const KIND_EMOJI: Record<PlaceKind, string> = {
  country: "🌍",
  city: "🏙️",
  restaurant: "🍽️",
  attraction: "🎡",
};

/** A place to visit. Unknown values stay null (coordinates are either both set or both null). */
export type Place = {
  id: string;
  kind: PlaceKind;
  name: string;
  /** ISO 3166-1 alpha-2 (upper case). Required for countries. */
  countryCode: string | null;
  city: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  cuisine: string | null;
  /** Free text, e.g. bar, restaurant, breakfast place, café. */
  venueStyle: string | null;
  notes: string | null;
  /** 1-5 stars; null = not rated. */
  rating: number | null;
  status: PlaceStatus;
  visitedOn: string | null;
  createdAt: string;
};

export type PlaceFilters = {
  kind: PlaceKind;
  status: "all" | PlaceStatus;
  country: string | null;
  city: string | null;
  cuisine: string | null;
  style: string | null;
  query: string;
};

/** One Nominatim hit, normalised (server → client). */
export type GeoResult = {
  name: string;
  city: string | null;
  countryCode: string | null;
  address: string | null;
  lat: number;
  lng: number;
  cuisine: string | null;
  /** Raw OSM amenity/shop/tourism type, e.g. "restaurant", "cafe", "bar". */
  osmType: string | null;
};
