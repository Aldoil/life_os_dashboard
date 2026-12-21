import "server-only";

import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";

export type OwnerSession = {
  userId: string;
  email: string | null;
};

export type SessionCheckResult =
  | { status: "unauthenticated" }
  | { status: "mfa_required" }
  | { status: "forbidden"; reason: "not_owner" }
  | { status: "ok"; session: OwnerSession };

/**
 * Single source of truth for "is this request allowed to see owner data".
 * Every authenticated route (layout or route handler) must call this and
 * act on the result — there is no middleware-only shortcut, because
 * middleware cannot safely read AAL/claims for every edge runtime and
 * because defense-in-depth is required per docs/07_SECURITY_TESTING.md
 * ("Single user is not a reason to skip auth").
 *
 * Enforces, in order:
 *  1. A Supabase session exists.
 *  2. The session has reached AAL2 (completed TOTP MFA challenge) — required
 *     for all private data and privileged actions.
 *  3. The authenticated user id matches the one provisioned OWNER_USER_ID.
 *     Any other user id (e.g. a second account someone manages to create)
 *     is explicitly denied, never silently scoped — this is what the G1
 *     acceptance test "second-user denied" exercises.
 */
export async function checkOwnerSession(): Promise<SessionCheckResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "unauthenticated" };
  }

  const { data: aal, error: aalError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (aalError) {
    return { status: "unauthenticated" };
  }

  if (aal.currentLevel !== "aal2") {
    return { status: "mfa_required" };
  }

  const env = serverEnv();
  if (user.id !== env.OWNER_USER_ID) {
    return { status: "forbidden", reason: "not_owner" };
  }

  return {
    status: "ok",
    session: { userId: user.id, email: user.email ?? null },
  };
}

/**
 * Convenience wrapper for Server Components / layouts that should redirect
 * on anything other than "ok". Route Handlers (API routes) should call
 * `checkOwnerSession` directly and return a proper 401/403 JSON response
 * instead of redirecting.
 */
export async function requireOwnerSession(
  redirectTo: (
    reason: "unauthenticated" | "mfa_required" | "forbidden",
  ) => never,
): Promise<OwnerSession> {
  const result = await checkOwnerSession();

  if (result.status === "ok") {
    return result.session;
  }

  if (result.status === "mfa_required") {
    redirectTo("mfa_required");
  } else if (result.status === "forbidden") {
    redirectTo("forbidden");
  } else {
    redirectTo("unauthenticated");
  }

  throw new Error("unreachable");
}
