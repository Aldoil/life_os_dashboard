"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { signInAction, verifyMfaAction } from "@/features/auth/actions";
import { initialSignInState, initialMfaState } from "@/features/auth/schemas";

export function SignInForm({ locale }: { locale: string }) {
  const t = useTranslations("auth");
  const [signInState, signInFormAction, signInPending] = useActionState(
    signInAction,
    initialSignInState,
  );
  const [mfaState, mfaFormAction, mfaPending] = useActionState(
    verifyMfaAction,
    initialMfaState,
  );

  if (signInState.status === "mfa_required") {
    return (
      <form action={mfaFormAction} className="flex flex-col gap-4">
        <h1 className="text-lg font-semibold">{t("mfaTitle")}</h1>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="factorId" value={signInState.factorId} />
        <input
          type="hidden"
          name="challengeId"
          value={signInState.challengeId}
        />
        <label className="flex flex-col gap-1 text-sm">
          {t("mfaCode")}
          <input
            name="code"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="one-time-code"
            required
            className="rounded-md border border-border bg-surface-muted px-3 py-2 tracking-widest"
          />
        </label>
        {mfaState.status === "error" && (
          <p className="text-sm text-danger">{t(mfaState.errorKey ?? "genericError")}</p>
        )}
        <button
          type="submit"
          disabled={mfaPending}
          className="rounded-md bg-accent px-4 py-2 font-medium text-background disabled:opacity-60"
        >
          {t("verify")}
        </button>
      </form>
    );
  }

  return (
    <form action={signInFormAction} className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">{t("signInTitle")}</h1>
      <input type="hidden" name="locale" value={locale} />
      <label className="flex flex-col gap-1 text-sm">
        {t("email")}
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          className="rounded-md border border-border bg-surface-muted px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("password")}
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          className="rounded-md border border-border bg-surface-muted px-3 py-2"
        />
      </label>
      {signInState.status === "error" && (
        <p className="text-sm text-danger">
          {t(signInState.errorKey ?? "genericError")}
        </p>
      )}
      <button
        type="submit"
        disabled={signInPending}
        className="rounded-md bg-accent px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        {t("signIn")}
      </button>
    </form>
  );
}
