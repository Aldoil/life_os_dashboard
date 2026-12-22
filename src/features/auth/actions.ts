"use server";

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { PASSWORD_RECOVERY_COOKIE } from "./redirects";
import {
  signInSchema,
  mfaChallengeSchema,
  passwordResetRequestSchema,
  updatePasswordSchema,
  type SignInActionState,
  type MfaActionState,
  type PasswordResetRequestState,
  type UpdatePasswordState,
} from "./schemas";

/**
 * Step 1: password sign-in. On success this only reaches Supabase's AAL1 —
 * the caller must still complete the TOTP challenge below before
 * `requireOwnerSession()` will allow access to any protected route.
 *
 * Denies anything other than the single provisioned OWNER_USER_ID, even if
 * Supabase itself accepted the password (e.g. a second account created by
 * mistake) — this is the "second-user denied" behaviour required by
 * docs/08_ROADMAP.md's G1 acceptance criteria.
 */
export async function signInAction(
  _prevState: SignInActionState,
  formData: FormData,
): Promise<SignInActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return { status: "error", errorKey: "invalidCredentials" };
  }

  const { email, password } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { status: "error", errorKey: "invalidCredentials" };
  }

  if (data.user.id !== serverEnv().OWNER_USER_ID) {
    await supabase.auth.signOut();
    return { status: "error", errorKey: "accessDenied" };
  }

  const { data: factorsData, error: factorsError } =
    await supabase.auth.mfa.listFactors();

  const verifiedTotp = factorsData?.totp.find((f) => f.status === "verified");

  if (factorsError) {
    await supabase.auth.signOut();
    return { status: "error", errorKey: "genericError" };
  }

  if (!verifiedTotp) {
    const { data: enrollData, error: enrollError } =
      await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "LIFE OS owner",
      });

    if (enrollError || !enrollData?.totp) {
      await supabase.auth.signOut();
      return { status: "error", errorKey: "genericError" };
    }

    return {
      status: "mfa_enrollment_required",
      factorId: enrollData.id,
      qrCode: enrollData.totp.qr_code,
      totpSecret: enrollData.totp.secret,
    };
  }

  const { data: challengeData, error: challengeError } =
    await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });

  if (challengeError || !challengeData) {
    await supabase.auth.signOut();
    return { status: "error", errorKey: "genericError" };
  }

  return {
    status: "mfa_required",
    factorId: verifiedTotp.id,
    challengeId: challengeData.id,
  };
}

export async function requestPasswordResetAction(
  _prevState: PasswordResetRequestState,
  formData: FormData,
): Promise<PasswordResetRequestState> {
  const parsed = passwordResetRequestSchema.safeParse({
    email: formData.get("email"),
    locale: formData.get("locale"),
  });
  if (!parsed.success) {
    return { status: "error", errorKey: "invalidEmail" };
  }

  const origin = await requestOrigin();
  if (!origin) {
    return { status: "error", errorKey: "genericError" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}/${parsed.data.locale}/update-password`,
    },
  );

  if (error) {
    if (
      error.code === "over_email_send_rate_limit" ||
      error.status === 429
    ) {
      return { status: "error", errorKey: "emailRateLimited" };
    }
    console.error("password reset request failed", {
      status: error.status,
      code: error.code,
    });
    return { status: "error", errorKey: "genericError" };
  }

  // Supabase deliberately returns the same outcome for unknown addresses.
  return { status: "success" };
}

export async function updatePasswordAction(
  _prevState: UpdatePasswordState,
  formData: FormData,
): Promise<UpdatePasswordState> {
  const input = {
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    locale: formData.get("locale"),
  };
  const parsed = updatePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      errorKey:
        input.password !== input.confirmPassword
          ? "passwordsDoNotMatch"
          : "invalidPassword",
    };
  }

  const supabase = await createClient();
  const cookieStore = await cookies();
  if (cookieStore.get(PASSWORD_RECOVERY_COOKIE)?.value !== "1") {
    return { status: "error", errorKey: "recoverySessionExpired" };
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
    return { status: "error", errorKey: "recoverySessionExpired" };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (updateError) {
    return { status: "error", errorKey: "genericError" };
  }

  await supabase.auth.signOut({ scope: "global" });
  cookieStore.delete(PASSWORD_RECOVERY_COOKIE);
  redirect(`/${parsed.data.locale}/login?passwordUpdated=1`);
}

async function requestOrigin(): Promise<string | null> {
  const requestHeaders = await headers();
  const rawOrigin = requestHeaders.get("origin");
  if (rawOrigin) {
    try {
      const origin = new URL(rawOrigin);
      if (origin.protocol === "http:" || origin.protocol === "https:") {
        return origin.origin;
      }
    } catch {
      return null;
    }
  }

  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  if (!host) return null;
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  if (protocol !== "http" && protocol !== "https") return null;
  try {
    return new URL(`${protocol}://${host}`).origin;
  } catch {
    return null;
  }
}

/**
 * Step 2: verify the TOTP code against the open MFA challenge. On success
 * the session reaches AAL2 and we redirect into the locale-prefixed
 * authenticated shell. Does not re-check owner id here because the session
 * already belongs to the user checked in `signInAction`; `requireOwnerSession`
 * re-verifies it again on every protected layout regardless.
 */
export async function verifyMfaAction(
  _prevState: MfaActionState,
  formData: FormData,
): Promise<MfaActionState> {
  const parsed = mfaChallengeSchema.safeParse({
    code: formData.get("code"),
    factorId: formData.get("factorId"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return { status: "error", errorKey: "invalidMfaCode" };
  }

  const { code, factorId, locale } = parsed.data;
  const challengeId = formData.get("challengeId");

  if (typeof challengeId !== "string" || challengeId.length === 0) {
    return { status: "error", errorKey: "genericError" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId,
    code,
  });

  if (error) {
    return { status: "error", errorKey: "invalidMfaCode" };
  }

  redirect(`/${locale}`);
}

/** After first-time enroll, challenge + verify upgrades the session to AAL2. */
export async function verifyMfaEnrollAction(
  _prevState: MfaActionState,
  formData: FormData,
): Promise<MfaActionState> {
  const parsed = mfaChallengeSchema.safeParse({
    code: formData.get("code"),
    factorId: formData.get("factorId"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return { status: "error", errorKey: "invalidMfaCode" };
  }

  const { code, factorId, locale } = parsed.data;
  const supabase = await createClient();

  const { data: challengeData, error: challengeError } =
    await supabase.auth.mfa.challenge({ factorId });

  if (challengeError || !challengeData) {
    return { status: "error", errorKey: "genericError" };
  }

  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code,
  });

  if (verifyError) {
    return { status: "error", errorKey: "invalidMfaCode" };
  }

  redirect(`/${locale}`);
}

export async function signOutAction(formData: FormData): Promise<void> {
  const locale = formData.get("locale");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${typeof locale === "string" && locale ? locale : "pl"}/login`);
}
