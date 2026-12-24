import { NextResponse, type NextRequest } from "next/server";
import { weeklyNoteSchema } from "@/features/review/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

/** Upsert the note of a week; an empty body removes it. Idempotent. */
export async function PUT(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = weeklyNoteSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const { weekStart, body } = parsed.data;
  const supabase = await createClient();
  if (body === "") {
    const { error } = await supabase
      .from("planner_weekly_notes")
      .delete()
      .eq("owner_id", guard.session.userId)
      .eq("week_start", weekStart);
    if (error) return apiError(503, "DATABASE_ERROR", "errors.database");
  } else {
    const { error } = await supabase
      .from("planner_weekly_notes")
      .upsert({ owner_id: guard.session.userId, week_start: weekStart, body }, { onConflict: "owner_id,week_start" });
    if (error) return apiError(503, "DATABASE_ERROR", "errors.database");
  }
  return NextResponse.json({ data: { weekStart, saved: body !== "" } });
}
