import { isKnownWeatherCode } from "./weather-codes";

export function weatherSummaryKey(
  code: number | null,
): "unknownCondition" | `codes.${number}` {
  if (code == null || !isKnownWeatherCode(code)) {
    return "unknownCondition";
  }
  return `codes.${code}`;
}