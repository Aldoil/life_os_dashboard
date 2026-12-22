import { NextResponse } from "next/server";

/**
 * Unauthenticated, no-payload health check. Returns no user data, no
 * provider status, nothing sensitive — safe to hit from an uptime monitor.
 * Per-module sync health (last_success_at, stale/error state) is exposed
 * only behind owner auth once a module gate adds it.
 */
export function GET() {
  return NextResponse.json({ status: "ok" });
}
