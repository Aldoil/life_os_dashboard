import { NextResponse, type NextRequest } from "next/server";
import { todoInputSchema } from "@/features/planner/schemas";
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
  const parsed = todoInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const todo = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("todo_items")
    .insert({
      owner_id: guard.session.userId,
      title: todo.title,
      description: todo.description,
      people: todo.people,
      category: todo.category,
      place: todo.place,
      due_date: todo.dueDate,
      due_time: todo.dueTime,
      priority: todo.priority,
      goal_id: todo.goalId,
      recurrence: todo.recurrence,
      duration_min: todo.durationMin,
    })
    .select("id")
    .single();
  if (error || !data) return apiError(503, "DATABASE_ERROR", "errors.database");

  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
