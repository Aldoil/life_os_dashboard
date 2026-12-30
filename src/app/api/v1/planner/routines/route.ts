import { NextResponse, type NextRequest } from "next/server";
import { routineInputSchema } from "@/features/routine/schemas";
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
  const parsed = routineInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_routines")
    .insert({
      owner_id: guard.session.userId,
      title: parsed.data.title,
      weekdays: parsed.data.weekdays,
      start_time: parsed.data.startTime,
      notes: parsed.data.notes,
    })
    .select("id")
    .single();
  if (error || !data) return apiError(503, "DATABASE_ERROR", "errors.database");
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
