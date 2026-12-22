import { weatherConditionKey } from "./presentation";

export function weatherSummaryKey(code: number | null) {
  return weatherConditionKey(code);
}