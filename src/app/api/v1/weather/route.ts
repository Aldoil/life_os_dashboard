import { NextResponse, type NextRequest } from "next/server";
import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { weatherLocationSchema } from "@/features/weather/location-schema";
import {
  defaultWeatherLocation,
  toWeatherLocation,
} from "@/features/weather/locations";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const hasCoordinates = params.has("latitude") || params.has("longitude");
  let location = defaultWeatherLocation();

  if (hasCoordinates) {
    const parsed = weatherLocationSchema.safeParse({
      source: params.get("source") === "geolocation" ? "geolocation" : "manual",
      label: params.get("label") ?? "",
      latitude: Number(params.get("latitude")),
      longitude: Number(params.get("longitude")),
      timezone: params.get("timezone") ?? "",
      countryCode: params.get("countryCode") || null,
    });
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            messageKey: "errors.weather.unknownLocation",
            requestId: null,
            retryAfterSeconds: null,
          },
        },
        { status: 400 },
      );
    }
    location = toWeatherLocation(parsed.data);
  }

  const result = await getWeatherSnapshot(location);

  if (!result.ok) {
    return NextResponse.json(
      {
        error: {
          code: "UPSTREAM_UNAVAILABLE",
          messageKey: "errors.weather.unavailable",
          requestId: null,
          retryAfterSeconds: 60,
        },
      },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { data: result.data, meta: result.meta },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}