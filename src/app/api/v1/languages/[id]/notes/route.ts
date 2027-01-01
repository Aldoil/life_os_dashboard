import { NextResponse, type NextRequest } from "next/server";
import { dbError, isUuid, readBody } from "@/features/languages/api";
import { noteInputSchema } from "@/features/languages/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id } = await context.params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "errors.validation");
  const body = await readBody(request, noteInputSchema);
  if (!body.ok) return body.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_notes")
    .insert({ owner_id: guard.session.userId, language_id: id, section: body.data.section, title: body.data.title, body: body.data.body })
    .select("id")
    .single();
  if (error || !data) return dbError(error ?? {});
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
