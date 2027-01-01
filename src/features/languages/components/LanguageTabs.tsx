"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

function Tabs({ languageId }: { languageId: string }) {
  const t = useTranslations("languages.tabs");
  const locale = useLocale();
  const pathname = usePathname();
  const demo = useSearchParams().get("demo") === "1" ? "?demo=1" : "";
  const base = `/${locale}/languages/${languageId}`;
  const tabs = [
    { href: base, label: t("practice"), icon: "🎲" },
    { href: `${base}/vocab`, label: t("vocab"), icon: "📚" },
    { href: `${base}/grammar`, label: t("grammar"), icon: "🕰️" },
    { href: `${base}/notes`, label: t("notes"), icon: "📝" },
  ];
  return (
    <nav aria-label={t("label")} className="mb-5 flex max-w-full overflow-x-auto rounded-full w-fit border border-white/10 bg-white/[0.04] p-1 text-sm">
      <Link href={`/${locale}/languages${demo}`} className="whitespace-nowrap rounded-full px-4 py-1.5 text-foreground/70 transition-colors hover:bg-white/10">
        <span aria-hidden="true">← </span>
        {t("all")}
      </Link>
      {tabs.map((tab) => {
        const active = tab.href === base ? pathname === base : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={`${tab.href}${demo}`}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 transition-colors ${active ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}
          >
            <span aria-hidden="true">{tab.icon} </span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function LanguageTabs({ languageId }: { languageId: string }) {
  return (
    <Suspense fallback={null}>
      <Tabs languageId={languageId} />
    </Suspense>
  );
}
