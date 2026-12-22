import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { checkOwnerSession, type OwnerSession } from "@/lib/auth/session";

export function apiError(
  status: number,
  code: string,
  messageKey: string,
  extra: Record<string, unknown> = {},
) {
  return NextResponse.json({ error: { code, messageKey, ...extra } }, { status });
}

/**
 * Standard guard for owner-only JSON routes: same-origin check for mutating
 * requests, then a full owner session (AAL2 + OWNER_USER_ID) check.
 */
export async function guardOwnerRequest(
  request: NextRequest,
  options: { mutating: boolean },
): Promise<{ ok: true; session: OwnerSession } | { ok: false; response: NextResponse }> {
  if (options.mutating) {
    const origin = request.headers.get("origin");
    if (origin == null || origin !== request.nextUrl.origin) {
      return {
        ok: false,
        response: apiError(403, "INVALID_ORIGIN", "errors.invalidOrigin"),
      };
    }
  }
  const result = await checkOwnerSession();
  if (result.status !== "ok") {
    return {
      ok: false,
      response: apiError(
        result.status === "forbidden" ? 403 : 401,
        result.status.toUpperCase(),
        `errors.${result.status}`,
      ),
    };
  }
  return { ok: true, session: result.session };
}
