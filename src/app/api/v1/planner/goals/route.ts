import { NextResponse, type NextRequest } from "next/server";
import { periodRange } from "@/features/goals/goals";
import { goalInputSchema } from "@/features/goals/schemas";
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
  const parsed = goalInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const goal = parsed.data;
  const range = periodRange(goal.period, goal.date);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_goals")
    .insert({
      owner_id: guard.session.userId,
      title: goal.title,
      parent_id: goal.parentId,
      period: goal.period,
      period_start: range.start,
      period_end: range.end,
      target: goal.target,
      // The unit of a metric-linked goal comes from the metric, not from free text.
      unit: goal.metricKey ? null : goal.unit,
      metric_key: goal.metricKey,
      manual_progress: goal.metricKey ? null : goal.manualProgress,
    })
    .select("id")
    .single();
  if (error || !data) {
    return error?.code === "23514"
      ? apiError(400, "VALIDATION_ERROR", "errors.validation")
      : apiError(503, "DATABASE_ERROR", "errors.database");
  }
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
