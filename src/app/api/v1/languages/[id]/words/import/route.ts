import { NextResponse, type NextRequest } from "next/server";
import { dbError, isUuid, readBody } from "@/features/languages/api";
import { wordImportSchema } from "@/features/languages/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { createClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };
const CHUNK = 200;

/**
 * Bulk add of already parsed rows (the client parses and previews the text).
 * Idempotent: pairs (term + translation, case-insensitive) that already exist are skipped and counted.
 */
export async function POST(request: NextRequest, context: Context) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;
  const { id } = await context.params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "errors.validation");
  const body = await readBody(request, wordImportSchema);
  if (!body.ok) return body.response;

  const supabase = await createClient();
  const existing = await supabase.from("study_words").select("term, translation").eq("language_id", id).limit(50000);
  if (existing.error) return dbError(existing.error);
  const key = (term: string, translation: string) => `${term.toLowerCase()}|${translation.toLowerCase()}`;
  const known = new Set((existing.data ?? []).map((r) => key(String(r.term), String(r.translation))));

  const fresh: typeof body.data.items = [];
  for (const item of body.data.items) {
    const k = key(item.term, item.translation);
    if (known.has(k)) continue;
    known.add(k);
    fresh.push(item);
  }

  const rows = fresh.map((item) => ({ owner_id: guard.session.userId, language_id: id, term: item.term, translation: item.translation, example: item.example }));
  let imported = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const { error } = await supabase.from("study_words").insert(chunk);
    if (!error) {
      imported += chunk.length;
      continue;
    }
    if (error.code !== "23505") return dbError(error);
    // A concurrent import added some of these pairs: fall back to row by row.
    for (const row of chunk) {
      const single = await supabase.from("study_words").insert(row);
      if (!single.error) imported += 1;
      else if (single.error.code !== "23505") return dbError(single.error);
    }
  }
  return NextResponse.json({ data: { imported, duplicates: body.data.items.length - imported } }, { status: 201 });
}
