"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { signOutAction } from "@/features/auth/actions";

type NavItem = { href: string; label: string };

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
    <div className="flex min-h-screen flex-1">
      <aside className="flex w-56 flex-col gap-1 border-r border-border bg-surface p-4">
        <p className="mb-4 px-2 text-sm font-semibold tracking-wide text-foreground/80">
          {t("appName")}
        </p>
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
                className={`rounded-md px-2 py-1.5 text-sm transition-colors ${
                  isActive
                    ? "bg-surface-muted text-foreground"
                    : "text-foreground/70 hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
        <div className="flex items-center gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => switchLocale(locale === "pl" ? "en" : "pl")}
            className="rounded-md px-2 py-1 text-xs text-foreground/70 hover:bg-surface-muted"
          >
            {locale === "pl" ? "EN" : "PL"}
          </button>
          {!localPreview && (
            <form action={signOutAction} className="flex-1">
              <input type="hidden" name="locale" value={locale} />
              <button
                type="submit"
                className="w-full rounded-md px-2 py-1 text-left text-xs text-foreground/70 hover:bg-surface-muted"
              >
                {t("signOut")}
              </button>
            </form>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {localPreview && (
          <div
            role="status"
            className="border-b border-warning/40 bg-warning/10 px-6 py-2 text-sm text-warning"
          >
            {t("localPreview")}
          </div>
        )}
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
