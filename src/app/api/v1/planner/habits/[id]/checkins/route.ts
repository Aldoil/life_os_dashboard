import { NextResponse, type NextRequest } from "next/server";
import { CHECKIN_LOOKBACK_DAYS } from "@/features/habits/read-habits";
import { checkinSchema } from "@/features/habits/schemas";
import { addDays } from "@/features/sport/calculations";
import { localToday } from "@/features/sport/get-sport-data";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Context = { params: Promise<{ id: string }> };

/** Idempotent: `done: true` records the check-in, `done: false` removes it. Future dates are rejected. */
export async function PUT(request: NextRequest, context: Context) {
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
  const parsed = checkinSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const today = localToday();
  const { date, done } = parsed.data;
  if (date > today || date < addDays(today, -CHECKIN_LOOKBACK_DAYS)) {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }

  const supabase = await createClient();
  if (done) {
    const { error } = await supabase
      .from("planner_habit_checkins")
      .upsert(
        { owner_id: guard.session.userId, habit_id: id, local_date: date },
        { onConflict: "habit_id,local_date", ignoreDuplicates: true },
      );
    if (error) {
      return error.code === "23514" || error.code === "23503"
        ? apiError(404, "NOT_FOUND", "errors.notFound")
        : apiError(503, "DATABASE_ERROR", "errors.database");
    }
  } else {
    const { error } = await supabase
      .from("planner_habit_checkins")
      .delete()
      .eq("habit_id", id)
      .eq("local_date", date)
      .eq("owner_id", guard.session.userId);
    if (error) return apiError(503, "DATABASE_ERROR", "errors.database");
  }
  return NextResponse.json({ data: { habitId: id, date, done } });
}
