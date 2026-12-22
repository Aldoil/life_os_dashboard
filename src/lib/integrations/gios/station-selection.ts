export type GiosStation = {
  id: number;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
};

export type NearbyGiosStation = GiosStation & {
  distanceKm: number;
};

const EARTH_RADIUS_KM = 6_371;

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

export function haversineDistanceKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
): number {
  const latitudeDelta = toRadians(latitudeB - latitudeA);
  const longitudeDelta = toRadians(longitudeB - longitudeA);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(latitudeA)) *
      Math.cos(toRadians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export function findNearestGiosStation(
  stations: GiosStation[],
  latitude: number,
  longitude: number,
  maxDistanceKm = 50,
): NearbyGiosStation | null {
  return (
    findNearbyGiosStations(
      stations,
      latitude,
      longitude,
      maxDistanceKm,
    )[0] ?? null
  );
}

export function findNearbyGiosStations(
  stations: GiosStation[],
  latitude: number,
  longitude: number,
  maxDistanceKm = 50,
): NearbyGiosStation[] {
  return stations
    .map((station) => ({
      ...station,
      distanceKm: haversineDistanceKm(
        latitude,
        longitude,
        station.latitude,
        station.longitude,
      ),
    }))
    .filter((station) => station.distanceKm <= maxDistanceKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
