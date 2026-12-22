import { NextResponse, type NextRequest } from "next/server";
import { syncWindowSchema } from "@/features/sport/schemas";
import { localToday } from "@/features/sport/get-sport-data";
import { apiError, guardOwnerRequest } from "@/lib/api/owner-request";
import { GarminClient, GarminError } from "@/lib/integrations/garmin/client";
import { recordSyncOutcome, syncGarminWindow } from "@/lib/integrations/garmin/sync";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

/**
 * Owner-initiated import of one bounded date window from the Garmin Personal
 * API (read-only upstream). Idempotent: re-running a window never duplicates.
 */
export async function POST(request: NextRequest) {
  const guard = await guardOwnerRequest(request, { mutating: true });
  if (!guard.ok) return guard.response;

  const apiKey = process.env.GARMIN_PERSONAL_API_KEY;
  if (!apiKey) {
    return apiError(409, "NOT_CONFIGURED", "errors.sport.notConfigured");
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }
  const parsed = syncWindowSchema(localToday()).safeParse(json);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "errors.validation");
  }

  const supabase = await createClient();
  const ownerId = guard.session.userId;
  const client = new GarminClient({ apiKey });
  const { from, to } = parsed.data;

  try {
    const result = await syncGarminWindow(supabase, ownerId, client, from, to);
    const partial = result.failedSources.length > 0;
    await recordSyncOutcome(supabase, ownerId, { ok: true, from, to, partial });
    return NextResponse.json(
      { data: { from, to, ...result, partial } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const code = error instanceof GarminError ? error.code : "sync_failed";
    await recordSyncOutcome(supabase, ownerId, { ok: false, errorCode: code });
    // Safe error: only a code, never upstream bodies, keys or tokens.
    const status = code === "auth_failed" ? 502 : code === "rate_limited" ? 429 : 502;
    return apiError(status, "SYNC_FAILED", "errors.sport.syncFailed", { reason: code });
  }
}
