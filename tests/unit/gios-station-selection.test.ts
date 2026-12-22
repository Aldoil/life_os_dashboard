import { describe, expect, it } from "vitest";
import {
  findNearestGiosStation,
  haversineDistanceKm,
  type GiosStation,
} from "@/lib/integrations/gios/station-selection";

const poznan: GiosStation = {
  id: 944,
  code: "WpPoznDabrow",
  name: "Poznań, ul. Dąbrowskiego",
  latitude: 52.420319,
  longitude: 16.877289,
};

describe("GIOŚ station selection", () => {
  it("calculates distance using geographic coordinates", () => {
    const distance = haversineDistanceKm(
      52.4064,
      16.9252,
      poznan.latitude,
      poznan.longitude,
    );

    expect(distance).toBeGreaterThan(3);
    expect(distance).toBeLessThan(4);
  });

  it("selects the nearest station inside the radius", () => {
    const farther = {
      ...poznan,
      id: 1,
      code: "farther",
      latitude: 52.7,
    };

    const result = findNearestGiosStation(
      [farther, poznan],
      52.4064,
      16.9252,
    );

    expect(result?.id).toBe(944);
    expect(result?.distanceKm).toBeGreaterThan(0);
  });

  it("returns null when no station is within 50 km", () => {
    expect(findNearestGiosStation([poznan], 54.352, 18.6466)).toBeNull();
  });
});
