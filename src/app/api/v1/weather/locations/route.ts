import { NextResponse, type NextRequest } from "next/server";
import { searchOpenMeteoLocations } from "@/lib/integrations/open-meteo/geocoding";

const QUERY_PATTERN = /^[\p{L}\p{M}\d .,'’-]+$/u;

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const language = request.nextUrl.searchParams.get("lang") === "en" ? "en" : "pl";

  if (
    query.length < 2 ||
    query.length > 80 ||
    !QUERY_PATTERN.test(query)
  ) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", messageKey: "errors.validation" } },
      { status: 400 },
    );
  }

  try {
    const data = await searchOpenMeteoLocations(query, language);
    return NextResponse.json(
      { data },
      {
        headers: {
          "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "UPSTREAM_UNAVAILABLE",
          messageKey: "errors.weather.geocodingUnavailable",
        },
      },
      { status: 503 },
    );
  }
}
