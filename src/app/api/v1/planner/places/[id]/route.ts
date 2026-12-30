import { NextResponse, type NextRequest } from "next/server";
import { placePatchSchema } from "@/features/places/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Context = { params: Promise<{ id: string }> };

const COLUMNS = {
  kind: "kind",
  name: "name",
  countryCode: "country_code",
  city: "city",
  address: "address",
  lat: "lat",
  lng: "lng",
  cuisine: "cuisine",
  venueStyle: "venue_style",
  notes: "notes",
  rating: "rating",
  status: "status",
  visitedOn: "visited_on",
} as const;

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID.test(id)) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = placePatchSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const update: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(COLUMNS)) {
    const value = parsed.data[key as keyof typeof COLUMNS];
    if (value !== undefined) update[column] = value;
  }
  // Back to "want" forgets the visit date.
  if (parsed.data.status === "want") update.visited_on = null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("places")
    .update(update)
    .eq("id", id)
    .eq("owner_id", guard.session.userId)
    .select("id");
  if (error) {
    if (error.code === "23505") return apiError(409, "DUPLICATE", "places.duplicate");
    return error.code === "23514"
      ? apiError(400, "VALIDATION_ERROR", "errors.validation")
      : apiError(503, "DATABASE_ERROR", "errors.database");
  }
  if (!data?.length) return apiError(404, "NOT_FOUND", "errors.notFound");
  return NextResponse.json({ data: { id } });
}

export async function DELETE(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID.test(id)) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const supabase = await createClient();
  const { error } = await supabase.from("places").delete().eq("id", id).eq("owner_id", guard.session.userId);
  if (error) return apiError(503, "DATABASE_ERROR", "errors.database");
  return new NextResponse(null, { status: 204 });
}
