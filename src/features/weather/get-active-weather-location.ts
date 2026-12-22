import "server-only";

import { cookies } from "next/headers";
import { checkOwnerSession } from "@/lib/auth/session";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_WEATHER_LOCATION,
  parseSerializedWeatherLocation,
  parseWeatherLocationRow,
  WEATHER_LOCATION_COOKIE,
  type WeatherLocationPreference,
} from "./location-schema";
import { toWeatherLocation, type WeatherLocation } from "./locations";

const SELECT_COLUMNS =
  "weather_location_source, weather_location_label, weather_latitude, weather_longitude, weather_timezone, weather_country_code";

export async function getActiveWeatherLocation(): Promise<WeatherLocation> {
  const preference = isLocalPreviewMode()
    ? await readPreviewPreference()
    : await readOwnerPreference();
  return toWeatherLocation(preference ?? DEFAULT_WEATHER_LOCATION);
}

async function readPreviewPreference(): Promise<WeatherLocationPreference | null> {
  const store = await cookies();
  return parseSerializedWeatherLocation(
    store.get(WEATHER_LOCATION_COOKIE)?.value,
  );
}

async function readOwnerPreference(): Promise<WeatherLocationPreference | null> {
  const session = await checkOwnerSession();
  if (session.status !== "ok") return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("owner_profile")
    .select(SELECT_COLUMNS)
    .eq("id", session.session.userId)
    .maybeSingle();

  if (error || !data) return null;
  try {
    return parseWeatherLocationRow(data);
  } catch {
    return null;
  }
}
