import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import {
  localeFromAuthRedirect,
  PASSWORD_RECOVERY_COOKIE,
  resolveAuthRedirect,
} from "@/features/auth/redirects";

const EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "email",
  "recovery",
  "invite",
  "email_change",
]);

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type");
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next");
  const locale = localeFromAuthRedirect(requestedNext);
  const supabase = await createClient();

  let callbackType: EmailOtpType | null = null;
  let callbackError = false;

  if (
    tokenHash &&
    rawType &&
    EMAIL_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    callbackType = rawType as EmailOtpType;
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: callbackType,
    });
    callbackError = Boolean(error);
  } else if (code) {
    const flowId = url.searchParams.get("sb_flow_id");
    const { error } = await supabase.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );
    callbackError = Boolean(error);
  } else {
    callbackError = true;
  }

  if (callbackError) {
    return NextResponse.redirect(
      new URL(`/${locale}/login?authError=invalidLink`, url.origin),
      303,
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (
    userError ||
    !user ||
    user.id !== serverEnv().OWNER_USER_ID
  ) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL(`/${locale}/login?authError=accessDenied`, url.origin),
      303,
    );
  }

  const kind =
    callbackType === "recovery" ||
    requestedNext?.includes("/update-password")
      ? "recovery"
      : "confirmation";
  const next = resolveAuthRedirect(requestedNext, url.origin, kind);
  if (kind === "recovery") {
    const cookieStore = await cookies();
    cookieStore.set(PASSWORD_RECOVERY_COOKIE, "1", {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 10 * 60,
    });
  }
  return NextResponse.redirect(new URL(next, url.origin), 303);
}
