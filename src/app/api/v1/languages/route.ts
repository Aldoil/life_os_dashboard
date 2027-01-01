import { NextResponse, type NextRequest } from "next/server";
import { dbError, readBody } from "@/features/languages/api";
import { languageInputSchema } from "@/features/languages/schemas";
import { guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const body = await readBody(request, languageInputSchema);
  if (!body.ok) return body.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_languages")
    .insert({ owner_id: guard.session.userId, name: body.data.name })
    .select("id")
    .single();
  if (error || !data) return dbError(error ?? {});
  return NextResponse.json({ data: { id: data.id } }, { status: 201 });
}
