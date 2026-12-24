import type { Place } from "./types";

/** Synthetic places for the labeled demo mode (never persisted; coordinates are rough city centres). */
export function buildDemoPlaces(): Place[] {
  const place = (n: number, extra: Partial<Place>): Place => ({
    id: `demo-${n}`,
    kind: "attraction",
    name: `Demo ${n}`,
    countryCode: null,
    city: null,
    address: null,
    lat: null,
    lng: null,
    cuisine: null,
    venueStyle: null,
    notes: null,
    rating: null,
    status: "want",
    visitedOn: null,
    createdAt: `2026-12-${String(10 + n).padStart(2, "0")}T10:00:00Z`,
    ...extra,
  });
  return [
    place(1, { kind: "country", name: "Japonia", countryCode: "JP" }),
    place(2, { kind: "country", name: "Włochy", countryCode: "IT", status: "visited", visitedOn: "2026-08-15" }),
    place(3, { kind: "country", name: "Portugalia", countryCode: "PT" }),
    place(4, { kind: "country", name: "Polska", countryCode: "PL", status: "visited", visitedOn: "2026-01-01" }),
    place(5, { kind: "city", name: "Kioto", countryCode: "JP", city: "Kioto", lat: 35.0116, lng: 135.7681 }),
    place(6, { kind: "city", name: "Lizbona", countryCode: "PT", city: "Lizbona", lat: 38.7223, lng: -9.1393 }),
    place(7, { kind: "restaurant", name: "Demo: pizzeria przy rynku", countryCode: "PL", city: "Poznań", lat: 52.4082, lng: 16.9335, cuisine: "włoska", venueStyle: "restauracja", notes: "Polecona przez znajomych.", rating: 4 }),
    place(8, { kind: "restaurant", name: "Demo: śniadaniownia", countryCode: "PL", city: "Poznań", lat: 52.4064, lng: 16.9252, cuisine: "polska", venueStyle: "śniadaniownia", status: "visited", visitedOn: "2026-11-02" }),
    place(9, { kind: "restaurant", name: "Demo: bar z ramenem", countryCode: "PL", city: "Warszawa", lat: 52.2297, lng: 21.0122, cuisine: "japońska", venueStyle: "bar" }),
    place(10, { kind: "restaurant", name: "Demo: kawiarnia", countryCode: "PL", city: "Kraków", lat: 50.0647, lng: 19.945, venueStyle: "kawiarnia" }),
    place(11, { kind: "attraction", name: "Demo: Wawel", countryCode: "PL", city: "Kraków", lat: 50.054, lng: 19.9353 }),
  ];
}
