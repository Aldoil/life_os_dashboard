import { NextResponse, type NextRequest } from "next/server";
import { dbError, isUuid, readBody } from "@/features/languages/api";
import { wordPatchSchema } from "@/features/languages/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string; wordId: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id, wordId } = await context.params;
  if (!isUuid(id) || !isUuid(wordId)) return apiError(400, "VALIDATION_ERROR", "errors.validation");
  const body = await readBody(request, wordPatchSchema);
  if (!body.ok) return body.response;

  const update: Record<string, unknown> = {};
  if (body.data.term !== undefined) update.term = body.data.term;
  if (body.data.translation !== undefined) update.translation = body.data.translation;
  if (body.data.example !== undefined) update.example = body.data.example;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_words")
    .update(update)
    .eq("id", wordId)
    .eq("language_id", id)
    .eq("owner_id", guard.session.userId)
    .select("id");
  if (error) return dbError(error);
  if (!data?.length) return apiError(404, "NOT_FOUND", "errors.notFound");
  return NextResponse.json({ data: { id: wordId } });
}

export async function DELETE(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id, wordId } = await context.params;
  if (!isUuid(id) || !isUuid(wordId)) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  const supabase = await createClient();
  const { error } = await supabase.from("study_words").delete().eq("id", wordId).eq("language_id", id).eq("owner_id", guard.session.userId);
  if (error) return dbError(error);
  return new NextResponse(null, { status: 204 });
}
