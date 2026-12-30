import { NextResponse, type NextRequest } from "next/server";
import { localToday } from "@/features/sport/get-sport-data";
import { serverEnv } from "@/lib/env";
import { timingSafeEqual } from "@/lib/crypto";
import { GarminClient, GarminError } from "@/lib/integrations/garmin/client";
import {
  SCHEDULED_MAX_REQUESTS,
  parseBackfill,
  planScheduledSync,
  shouldBackOff,
} from "@/lib/integrations/garmin/schedule";
import { recordSyncOutcome, syncGarminWindow } from "@/lib/integrations/garmin/sync";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export const maxDuration = 60;


/**
 * Bounded entry point the cron dispatcher calls (every 30 min) to refresh
 * Garmin data (docs/02_ARCHITECTURE.md). Auth is a shared bearer secret,
 * constant-time compared, never a user session; the secret is never logged.
 *
 * Cost control: tiered plan (fast sources every run, slow sources at fixed
 * slots, quiet hours skipped), 2-day window, unchanged rows are not
 * rewritten, a per-run request cap, and backoff after failures.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();

  if (!env.SYNC_DISPATCH_SECRET) {
    return NextResponse.json({ error: "sync_not_configured" }, { status: 503 });
  }
  const authHeader = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(authHeader, `Bearer ${env.SYNC_DISPATCH_SECRET}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!env.GARMIN_PERSONAL_API_KEY) {
    return NextResponse.json({ error: "garmin_not_configured" }, { status: 409 });
  }

  const now = new Date();
  const raw: unknown = await request.json().catch(() => null);
  // A backfill is an explicit owner action (same bearer secret), so quiet hours do not apply to it.
  const backfill = parseBackfill(raw, localToday(now));
  const plan = backfill ?? planScheduledSync(now);
  if (!plan) return NextResponse.json({ data: { skipped: "quiet_hours" } });

  const supabase = createServiceRoleClient();
  const ownerId = env.OWNER_USER_ID;

  const { data: connection } = await supabase
    .from("integration_connections")
    .select("status, last_attempt_at, last_error_code")
    .eq("owner_id", ownerId)
    .eq("provider", "garmin")
    .maybeSingle();
  const backoff = shouldBackOff(connection, now);
  if (backoff.skip) {
    return NextResponse.json({ data: { skipped: backoff.reason } });
  }

  const client = new GarminClient({
    apiKey: env.GARMIN_PERSONAL_API_KEY,
    maxRequests: SCHEDULED_MAX_REQUESTS,
  });
  try {
    const result = await syncGarminWindow(
      supabase,
      ownerId,
      client,
      plan.from,
      plan.to,
      plan.sources,
    );
    // Partial-source runs never widen confirmed coverage (see recordSyncOutcome).
    await recordSyncOutcome(supabase, ownerId, {
      ok: true,
      from: plan.from,
      to: plan.to,
      partial: backfill != null || result.failedSources.length > 0,
    });
    return NextResponse.json(
      { data: { ...plan, ...result } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const code = error instanceof GarminError ? error.code : "sync_failed";
    await recordSyncOutcome(supabase, ownerId, { ok: false, errorCode: code });
    return NextResponse.json({ error: "sync_failed", reason: code }, { status: 502 });
  }
}
