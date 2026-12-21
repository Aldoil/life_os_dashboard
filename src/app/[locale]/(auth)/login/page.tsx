import { SignInForm } from "@/features/auth/components/SignInForm";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <SignInForm locale={locale} />;
}
