import { NextResponse, type NextRequest } from "next/server";
import { dbError, isUuid, readBody } from "@/features/languages/api";
import { notePatchSchema } from "@/features/languages/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string; noteId: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id, noteId } = await context.params;
  if (!isUuid(id) || !isUuid(noteId)) return apiError(400, "VALIDATION_ERROR", "errors.validation");
  const body = await readBody(request, notePatchSchema);
  if (!body.ok) return body.response;

  const update: Record<string, unknown> = {};
  if (body.data.title !== undefined) update.title = body.data.title;
  if (body.data.body !== undefined) update.body = body.data.body;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_notes")
    .update(update)
    .eq("id", noteId)
    .eq("language_id", id)
    .eq("owner_id", guard.session.userId)
    .select("id");
  if (error) return dbError(error);
  if (!data?.length) return apiError(404, "NOT_FOUND", "errors.notFound");
  return NextResponse.json({ data: { id: noteId } });
}

export async function DELETE(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id, noteId } = await context.params;
  if (!isUuid(id) || !isUuid(noteId)) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const supabase = await createClient();
  const { error } = await supabase.from("study_notes").delete().eq("id", noteId).eq("language_id", id).eq("owner_id", guard.session.userId);
  if (error) return dbError(error);
  return new NextResponse(null, { status: 204 });
}
