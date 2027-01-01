import { NextResponse, type NextRequest } from "next/server";
import { dbError, isUuid, readBody } from "@/features/languages/api";
import { mapWordRow } from "@/features/languages/read-languages";
import { answerSchema } from "@/features/languages/schemas";
import { applyAnswer } from "@/features/languages/srs";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string; wordId: string }> };

/** Records "known" / "not known" for one word and moves it between Leitner boxes (server-side clock). */
export async function POST(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id, wordId } = await context.params;
  if (!isUuid(id) || !isUuid(wordId)) return apiError(400, "VALIDATION_ERROR", "errors.validation");
  const body = await readBody(request, answerSchema);
  if (!body.ok) return body.response;

  const supabase = await createClient();
  const read = await supabase.from("study_words").select("*").eq("id", wordId).eq("language_id", id).eq("owner_id", guard.session.userId).maybeSingle();
  if (read.error) return dbError(read.error);
  if (!read.data) return apiError(404, "NOT_FOUND", "errors.notFound");

  const word = mapWordRow(read.data as Record<string, unknown>);
  const next = applyAnswer(word, body.data.known, new Date());
  // Guarded by the counter we read: two simultaneous answers cannot both be applied on the same state.
  const { data, error } = await supabase
    .from("study_words")
    .update({ box: next.box, seen_count: next.seenCount, known_count: next.knownCount, last_seen_at: next.lastSeenAt })
    .eq("id", wordId)
    .eq("owner_id", guard.session.userId)
    .eq("seen_count", word.seenCount)
    .select("id");
  if (error) return dbError(error);
  if (!data?.length) return apiError(409, "CONFLICT", "errors.validation");
  return NextResponse.json({ data: { id: wordId, box: next.box } });
}
