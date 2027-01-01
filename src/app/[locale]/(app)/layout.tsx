import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { requireOwnerSession } from "@/lib/auth/session";
import { AppShell } from "@/components/dashboard/AppShell";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const localPreview = isLocalPreviewMode();

  if (!localPreview) {
    await requireOwnerSession(() => {
      // Any non-"ok" outcome (unauthenticated, mfa not yet completed, or a
      // non-owner session) sends the request back to /login. There is no
      // separate "forbidden" page: showing one would confirm to an
      // unauthorized caller that *something* exists behind it.
      redirect(`/${locale}/login`);
    });
  }

  const t = await getTranslations("nav");

  const navItems = [
    { href: `/${locale}`, label: t("overview"), icon: "🏠" },
    { href: `/${locale}/ambient`, label: t("ambient"), icon: "🌙" },
    { href: `/${locale}/sport`, label: t("sport"), icon: "🏃" },
    { href: `/${locale}/planner`, label: t("planner"), icon: "🗓️" },
    { href: `/${locale}/finance`, label: t("finance"), icon: "💳" },
    { href: `/${locale}/markets`, label: t("markets"), icon: "📈" },
    { href: `/${locale}/weather`, label: t("weather"), icon: "⛅" },
    { href: `/${locale}/recipes`, label: t("recipes"), icon: "🍳" },
    { href: `/${locale}/watchlist`, label: t("watchlist"), icon: "🎬" },
    { href: `/${locale}/languages`, label: t("languages"), icon: "🌍" },
    { href: `/${locale}/settings`, label: t("settings"), icon: "⚙️" },
  ];

  return (
    <AppShell locale={locale} navItems={navItems} localPreview={localPreview}>
      {children}
    </AppShell>
  );
}
