import "server-only";

import { createClient } from "@/lib/supabase/server";
import { PLACE_KINDS, type Place, type PlaceKind } from "./types";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function mapPlaceRow(row: Row): Place {
  const lat = num(row.lat);
  const lng = num(row.lng);
  return {
    id: String(row.id),
    kind: PLACE_KINDS.includes(row.kind as PlaceKind) ? (row.kind as PlaceKind) : "attraction",
    name: String(row.name ?? ""),
    countryCode: str(row.country_code),
    city: str(row.city),
    address: str(row.address),
    // Coordinates are all-or-nothing; a half-set pair is treated as unknown.
    lat: lat != null && lng != null ? lat : null,
    lng: lat != null && lng != null ? lng : null,
    cuisine: str(row.cuisine),
    venueStyle: str(row.venue_style),
    notes: str(row.notes),
    rating: typeof row.rating === "number" && row.rating >= 1 && row.rating <= 5 ? row.rating : null,
    status: row.status === "visited" ? "visited" : "want",
    visitedOn: str(row.visited_on),
    createdAt: String(row.created_at),
  };
}

/** Reads the owner's places through RLS; null on failure (never a fake empty list). */
export async function readPlaces(): Promise<Place[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("places").select("*").order("created_at", { ascending: false }).limit(2000);
  if (error || !data) return null;
  return (data as Row[]).map(mapPlaceRow);
}
