import { NextResponse, type NextRequest } from "next/server";
import { searchRequestSchema } from "@/features/places/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { GeocodeError, searchPlaces } from "@/lib/geocode/nominatim";

/** Owner-triggered place search (OpenStreetMap Nominatim). Returns suggestions only; nothing is saved. */
export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = searchRequestSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  try {
    return NextResponse.json({ data: await searchPlaces(parsed.data.q, parsed.data.lang) });
  } catch (error) {
    const code = error instanceof GeocodeError ? error.code : "failed";
    return apiError(502, "GEOCODE_FAILED", `places.search.${code}`);
  }
}
