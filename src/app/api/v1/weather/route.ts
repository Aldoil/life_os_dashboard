import { NextResponse, type NextRequest } from "next/server";
import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";

export async function GET(request: NextRequest) {
  const locationId = request.nextUrl.searchParams.get("locationId");

  const result = await getWeatherSnapshot(locationId);

  if (!result.ok) {
    if (result.error === "unknown_location") {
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