import { NextResponse, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { timingSafeEqual } from "@/lib/crypto";

/**
 * Bounded entry point the cron dispatcher calls to run due sync jobs
 * (docs/02_ARCHITECTURE.md: "Cron worker calls bounded sync route; does not
 * execute in browser"). No adapters exist yet (G3+), so this intentionally
 * returns 501 after authenticating the caller — it exists in G1 only to
 * prove out the auth pattern: a shared bearer secret, never a user session,
 * never the anon/public key, constant-time compared, and never logged.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();

  if (!env.SYNC_DISPATCH_SECRET) {
    return NextResponse.json(
      { error: "sync_not_configured" },
      { status: 503 },
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.SYNC_DISPATCH_SECRET}`;

  if (!timingSafeEqual(authHeader, expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  return NextResponse.json(
    { error: "not_implemented", detail: "No sync adapters exist yet (G1)." },
    { status: 501 },
  );
}
