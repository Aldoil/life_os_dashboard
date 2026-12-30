import { NextResponse, type NextRequest } from "next/server";
import { habitPatchSchema } from "@/features/habits/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Context = { params: Promise<{ id: string }> };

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
  const parsed = habitPatchSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const patch = parsed.data;
  const update: Record<string, unknown> = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.cadence !== undefined) {
    update.cadence = patch.cadence;
    update.weekly_target = patch.cadence === "weekly" ? patch.weeklyTarget : null;
  }
  if (patch.archived !== undefined) update.archived = patch.archived;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_habits")
    .update(update)
    .eq("id", id)
    .eq("owner_id", guard.session.userId)
    .select("id");
  if (error) {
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
  const { error } = await supabase.from("planner_habits").delete().eq("id", id).eq("owner_id", guard.session.userId);
  if (error) return apiError(503, "DATABASE_ERROR", "errors.database");
  return new NextResponse(null, { status: 204 });
}
