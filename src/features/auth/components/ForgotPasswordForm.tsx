"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { requestPasswordResetAction } from "../actions";
import { initialPasswordResetRequestState } from "../schemas";

export function ForgotPasswordForm({ locale }: { locale: string }) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(
    requestPasswordResetAction,
    initialPasswordResetRequestState,
  );

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-lg font-semibold">{t("resetEmailSentTitle")}</h1>
        <p className="text-sm text-foreground/70">{t("resetEmailSentHint")}</p>
        <Link href="/login" className="text-sm text-accent hover:underline">
          {t("backToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">{t("forgotPasswordTitle")}</h1>
      <p className="text-sm text-foreground/70">{t("forgotPasswordHint")}</p>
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
      {state.status === "error" ? (
        <p className="text-sm text-danger">
          {t(state.errorKey ?? "genericError")}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-accent px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        {t("sendResetLink")}
      </button>
      <Link href="/login" className="text-sm text-accent hover:underline">
        {t("backToLogin")}
      </Link>
    </form>
  );
}
