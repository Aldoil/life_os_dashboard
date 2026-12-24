import { NextResponse, type NextRequest } from "next/server";
import { todoPatchSchema } from "@/features/planner/schemas";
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
  const parsed = todoPatchSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const patch = parsed.data;
  const update: Record<string, unknown> = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.description !== undefined) update.description = patch.description;
  if (patch.people !== undefined) update.people = patch.people;
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.place !== undefined) update.place = patch.place;
  if (patch.dueDate !== undefined) update.due_date = patch.dueDate;
  if (patch.dueTime !== undefined) update.due_time = patch.dueTime;
  if (patch.priority !== undefined) update.priority = patch.priority;
  if (patch.goalId !== undefined) update.goal_id = patch.goalId;
  // A time never outlives its date.
  if (patch.dueDate === null) update.due_time = null;
  if (patch.status !== undefined) {
    update.status = patch.status;
    // Done keeps the item; the completion time is always server-set.
    update.completed_at = patch.status === "done" ? new Date().toISOString() : null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("todo_items")
    .update(update)
    .eq("id", id)
    .eq("owner_id", guard.session.userId)
    .select("id");
  if (error) {
    // 23514 = check violation, e.g. clearing title, description and place at once.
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
  const { error } = await supabase
    .from("todo_items")
    .delete()
    .eq("id", id)
    .eq("owner_id", guard.session.userId);
  if (error) return apiError(503, "DATABASE_ERROR", "errors.database");

  return new NextResponse(null, { status: 204 });
}
