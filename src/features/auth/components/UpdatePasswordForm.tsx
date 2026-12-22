"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updatePasswordAction } from "../actions";
import { initialUpdatePasswordState } from "../schemas";

export function UpdatePasswordForm({ locale }: { locale: string }) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(
    updatePasswordAction,
    initialUpdatePasswordState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <h1 className="text-lg font-semibold">{t("updatePasswordTitle")}</h1>
      <p className="text-sm text-foreground/70">{t("updatePasswordHint")}</p>
      <input type="hidden" name="locale" value={locale} />
      <label className="flex flex-col gap-1 text-sm">
        {t("newPassword")}
        <input
          type="password"
          name="password"
          required
          minLength={12}
          maxLength={200}
          autoComplete="new-password"
          className="rounded-md border border-border bg-surface-muted px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("confirmPassword")}
        <input
          type="password"
          name="confirmPassword"
          required
          minLength={12}
          maxLength={200}
          autoComplete="new-password"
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
        {t("saveNewPassword")}
      </button>
    </form>
  );
}
