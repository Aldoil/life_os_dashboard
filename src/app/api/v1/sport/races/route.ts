import { NextResponse, type NextRequest } from "next/server";
import { raceInputSchema } from "@/features/sport/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = raceInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const race = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("races")
    .insert({
      owner_id: guard.session.userId,
      title: race.title,
      sport_type: race.sport,
      race_date: race.raceDate,
      location: race.location,
      distance_m: race.distanceKm ? Math.round(race.distanceKm * 1000) : null,
      target_time_sec: race.targetTimeSec ?? null,
      legs:
        race.sport === "multisport" && race.legs?.length
          ? race.legs.map((leg) => ({
              sport: leg.sport,
              distance_m: leg.distanceKm ? Math.round(leg.distanceKm * 1000) : null,
              target_time_sec: leg.targetTimeSec ?? null,
            }))
          : null,
    })
    .select("id")
    .single();
  if (error || !data) return apiError(503, "DATABASE_ERROR", "errors.database");

  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const supabase = await createClient();
  const { error } = await supabase
    .from("races")
    .delete()
    .eq("id", id)
    .eq("owner_id", guard.session.userId);
  if (error) return apiError(503, "DATABASE_ERROR", "errors.database");

  return new NextResponse(null, { status: 204 });
}
