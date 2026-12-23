import { NextResponse, type NextRequest } from "next/server";
import { parseRecipePage } from "@/features/recipes/import-parse";
import { importRequestSchema } from "@/features/recipes/schemas";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { fetchPublicPage, ImportError } from "@/lib/recipe-import/safe-fetch";

/** Reads one pasted recipe link and returns a DRAFT (nothing is saved). */
export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = importRequestSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "errors.validation");

  try {
    const { html, finalUrl } = await fetchPublicPage(parsed.data.url);
    return NextResponse.json({ data: parseRecipePage(html, finalUrl) });
  } catch (error) {
    const code = error instanceof ImportError ? error.code : "fetch_failed";
    return apiError(code === "invalid_url" || code === "blocked" ? 400 : 502, "IMPORT_FAILED", `recipes.import.${code}`);
  }
}
