import { NextResponse, type NextRequest } from "next/server";
import { placeInputSchema } from "@/features/places/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = placeInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const p = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("places")
    .insert({
      owner_id: guard.session.userId,
      kind: p.kind,
      name: p.name,
      country_code: p.countryCode,
      city: p.city,
      address: p.address,
      lat: p.lat,
      lng: p.lng,
      cuisine: p.cuisine,
      venue_style: p.venueStyle,
      notes: p.notes,
      rating: p.rating,
      status: p.status,
      visited_on: p.status === "visited" ? p.visitedOn : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    // 23505 = the country is already on the list.
    return error?.code === "23505"
      ? apiError(409, "DUPLICATE", "places.duplicate")
      : apiError(503, "DATABASE_ERROR", "errors.database");
  }
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
