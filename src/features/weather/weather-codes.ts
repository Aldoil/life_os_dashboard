/** WMO weather interpretation codes used by Open-Meteo (subset). */
const KNOWN_WMO_CODES = new Set([
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77,
  80, 81, 82, 85, 86, 95, 96, 99,
]);

export function isKnownWeatherCode(code: number): boolean {
  return KNOWN_WMO_CODES.has(code);
}