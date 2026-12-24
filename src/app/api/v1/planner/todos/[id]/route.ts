import { NextResponse, type NextRequest } from "next/server";
import { todoPatchSchema } from "@/features/planner/schemas";
import { nextOccurrence } from "@/features/planner/todos";
import { localToday } from "@/features/sport/get-sport-data";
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
  if (patch.recurrence !== undefined) update.recurrence = patch.recurrence;
  if (patch.durationMin !== undefined) update.duration_min = patch.durationMin;
  // A time never outlives its date.
  if (patch.dueDate === null) {
    update.due_time = null;
    update.duration_min = null;
    update.recurrence = "none";
  }
  if (patch.dueTime === null) update.duration_min = null;
  if (patch.status !== undefined) {
    update.status = patch.status;
    // Done keeps the item; the completion time is always server-set.
    update.completed_at = patch.status === "done" ? new Date().toISOString() : null;
  }

  const supabase = await createClient();

  // Completing a recurring item spawns the next occurrence. The update is guarded by the
  // status we read, so a double click (or two tabs) cannot spawn two copies.
  let before: Record<string, unknown> | null = null;
  if (patch.status === "done") {
    const read = await supabase.from("todo_items").select("*").eq("id", id).eq("owner_id", guard.session.userId).maybeSingle();
    if (read.error) return apiError(503, "DATABASE_ERROR", "errors.database");
    before = read.data as Record<string, unknown> | null;
    if (!before) return apiError(404, "NOT_FOUND", "errors.notFound");
  }

  let query = supabase.from("todo_items").update(update).eq("id", id).eq("owner_id", guard.session.userId);
  if (before) query = query.eq("status", String(before.status));
  const { data, error } = await query.select("id");
  if (error) {
    // 23514 = check violation, e.g. clearing title, description and place at once.
    return error.code === "23514"
      ? apiError(400, "VALIDATION_ERROR", "errors.validation")
      : apiError(503, "DATABASE_ERROR", "errors.database");
  }
  if (!data?.length) {
    // With a guard, no row means a concurrent request already changed the status: nothing to do.
    return before ? NextResponse.json({ data: { id } }) : apiError(404, "NOT_FOUND", "errors.notFound");
  }

  if (before && before.status !== "done") {
    const merged = { ...before, ...update };
    const rule = merged.recurrence;
    if ((rule === "daily" || rule === "weekly" || rule === "monthly") && typeof merged.due_date === "string") {
      const next = await supabase.from("todo_items").insert({
        owner_id: guard.session.userId,
        title: merged.title,
        description: merged.description,
        people: merged.people,
        category: merged.category,
        place: merged.place,
        due_date: nextOccurrence(merged.due_date, rule, localToday()),
        due_time: merged.due_time,
        duration_min: merged.duration_min,
        priority: merged.priority,
        goal_id: merged.goal_id,
        recurrence: rule,
      });
      // The completion itself succeeded; report a failed follow-up so the UI can refresh and the owner can retry.
      if (next.error) return apiError(503, "DATABASE_ERROR", "errors.database");
    }
  }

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
