import { NextResponse, type NextRequest } from "next/server";
import { periodRange } from "@/features/goals/goals";
import { goalPatchSchema } from "@/features/goals/schemas";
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
  const parsed = goalPatchSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const patch = parsed.data;
  const update: Record<string, unknown> = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.parentId !== undefined) update.parent_id = patch.parentId;
  if (patch.target !== undefined) update.target = patch.target;
  if (patch.unit !== undefined) update.unit = patch.unit;
  if (patch.metricKey !== undefined) {
    update.metric_key = patch.metricKey;
    // A metric-linked goal takes its progress and unit from the metric.
    if (patch.metricKey) {
      update.unit = null;
      update.manual_progress = null;
    }
  }
  if (patch.manualProgress !== undefined && !patch.metricKey) update.manual_progress = patch.manualProgress;
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.period !== undefined && patch.date !== undefined) {
    const range = periodRange(patch.period, patch.date);
    update.period = patch.period;
    update.period_start = range.start;
    update.period_end = range.end;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_goals")
    .update(update)
    .eq("id", id)
    .eq("owner_id", guard.session.userId)
    .select("id");
  if (error) {
    // 23514 = check violation (cycle, foreign parent, metric without target, ...).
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
  const { error } = await supabase.from("planner_goals").delete().eq("id", id).eq("owner_id", guard.session.userId);
  if (error) return apiError(503, "DATABASE_ERROR", "errors.database");
  return new NextResponse(null, { status: 204 });
}
