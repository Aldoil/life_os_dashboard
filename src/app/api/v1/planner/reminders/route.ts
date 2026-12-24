import { NextResponse, type NextRequest } from "next/server";
import { readDueReminders } from "@/features/reminders/read-reminders";
import { reminderInputSchema } from "@/features/reminders/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

/** GET ?due=1: pending reminders at or before now (polled by the in-app banner). */
export async function GET(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: false });
  if (!guard.ok) return guard.response;

  const due = await readDueReminders();
  if (due === null) return apiError(503, "DATABASE_ERROR", "errors.database");
  return NextResponse.json({ data: due, meta: { source: "planner_reminders", generatedAt: new Date().toISOString() } });
}

export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = reminderInputSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_reminders")
    .insert({ owner_id: guard.session.userId, title: parsed.data.title, remind_at: parsed.data.remindAt })
    .select("id")
    .single();
  if (error || !data) return apiError(503, "DATABASE_ERROR", "errors.database");
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
