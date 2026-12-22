import { NextResponse, type NextRequest } from "next/server";
import {
  parseWeatherLocationRow,
  weatherLocationSchema,
} from "@/features/weather/location-schema";
import { checkOwnerSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const SELECT_COLUMNS =
  "weather_location_source, weather_location_label, weather_latitude, weather_longitude, weather_timezone, weather_country_code";

export async function GET() {
  const session = await checkOwnerSession();
  if (session.status !== "ok") {
    return unauthorized(session.status);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("owner_profile")
    .select(SELECT_COLUMNS)
    .eq("id", session.session.userId)
    .single();

  if (error || !data) {
    return serviceError();
  }

  return NextResponse.json(
    { data: parseWeatherLocationRow(data) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: "INVALID_ORIGIN", messageKey: "errors.invalidOrigin" } },
      { status: 403 },
    );
  }

  const session = await checkOwnerSession();
  if (session.status !== "ok") {
    return unauthorized(session.status);
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return validationError();
  }

  const parsed = weatherLocationSchema.safeParse(json);
  if (!parsed.success) {
    return validationError();
  }

  const location = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("owner_profile")
    .update({
      weather_location_source: location.source,
      weather_location_label: location.label,
      weather_latitude: location.latitude,
      weather_longitude: location.longitude,
      weather_timezone: location.timezone,
      weather_country_code: location.countryCode,
    })
    .eq("id", session.session.userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error || !data) {
    return serviceError();
  }

  return NextResponse.json(
    { data: parseWeatherLocationRow(data) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  return origin != null && origin === request.nextUrl.origin;
}

function unauthorized(status: "unauthenticated" | "mfa_required" | "forbidden") {
  const code = status === "forbidden" ? 403 : 401;
  return NextResponse.json(
    { error: { code: status.toUpperCase(), messageKey: `errors.${status}` } },
    { status: code },
  );
}

function validationError() {
  return NextResponse.json(
    { error: { code: "VALIDATION_ERROR", messageKey: "errors.validation" } },
    { status: 400 },
  );
}

function serviceError() {
  return NextResponse.json(
    { error: { code: "DATABASE_ERROR", messageKey: "errors.database" } },
    { status: 503 },
  );
}
