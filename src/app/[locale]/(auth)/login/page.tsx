import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/features/auth/components/SignInForm";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const t = await getTranslations("auth");
  const notice =
    query.passwordUpdated === "1"
      ? t("passwordUpdated")
      : query.confirmed === "1"
        ? t("emailConfirmed")
        : query.authError === "accessDenied"
          ? t("accessDenied")
          : query.authError === "invalidLink"
            ? t("invalidRecoveryLink")
            : null;

  return (
    <div className="flex flex-col gap-4">
      {notice ? (
        <p role="status" className="rounded-md bg-surface-muted p-3 text-sm">
          {notice}
        </p>
      ) : null}
      <SignInForm locale={locale} />
    </div>
  );
}
