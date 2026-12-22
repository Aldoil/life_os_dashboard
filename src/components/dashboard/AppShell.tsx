"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { signOutAction } from "@/features/auth/actions";

type NavItem = { href: string; label: string; icon: string };

export function AppShell({
  locale,
  navItems,
  localPreview,
  children,
}: {
  locale: string;
  navItems: NavItem[];
  localPreview: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();

  function switchLocale(nextLocale: string) {
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div className="flex min-h-screen flex-1 gap-4 p-3 sm:p-4">
      <aside className="sticky top-4 flex h-[calc(100vh-2rem)] w-56 shrink-0 flex-col gap-1 rounded-[1.75rem] border border-white/10 bg-surface p-3 shadow-xl shadow-black/20">
        <div className="mb-4 flex items-center gap-3 px-2 pt-1">
          <span
            aria-hidden
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-background"
          >
            L
          </span>
          <p className="text-sm font-semibold tracking-wide">{t("appName")}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => {
            const isActive =
              item.href === `/${locale}`
                ? pathname === "/"
                : pathname.startsWith(
                    item.href.replace(new RegExp(`^/${locale}`), ""),
                  );
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 rounded-2xl px-2.5 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-white/90 font-medium text-slate-900"
                    : "text-foreground/70 hover:bg-white/10 hover:text-foreground"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-base ${
                    isActive ? "bg-slate-900/10" : "bg-white/[0.06]"
                  }`}
                >
                  {item.icon}
                </span>
                {item.label}
              </a>
            );
          })}
        </nav>
        <div className="flex items-center gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => switchLocale(locale === "pl" ? "en" : "pl")}
            className="rounded-xl px-2.5 py-1.5 text-xs text-foreground/70 hover:bg-white/10"
          >
            {locale === "pl" ? "EN" : "PL"}
          </button>
          {!localPreview && (
            <form action={signOutAction} className="flex-1">
              <input type="hidden" name="locale" value={locale} />
              <button
                type="submit"
                className="w-full rounded-xl px-2.5 py-1.5 text-left text-xs text-foreground/70 hover:bg-white/10"
              >
                {t("signOut")}
              </button>
            </form>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {localPreview && (
          <div
            role="status"
            className="rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning"
          >
            {t("localPreview")}
          </div>
        )}
        <main className="flex-1 pb-4">{children}</main>
      </div>
    </div>
  );
}
