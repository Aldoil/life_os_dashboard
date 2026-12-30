"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

function Tabs() {
  const t = useTranslations("planner.tabs");
  const locale = useLocale();
  const pathname = usePathname();
  const demo = useSearchParams().get("demo") === "1" ? "?demo=1" : "";
  const base = `/${locale}/planner`;
  const tabs = [
    { href: base, label: t("today"), icon: "☀️" },
    { href: `${base}/todo`, label: t("todo"), icon: "✅" },
    { href: `${base}/goals`, label: t("goals"), icon: "🎯" },
    { href: `${base}/routine`, label: t("routine"), icon: "🔁" },
    { href: `${base}/habits`, label: t("habits"), icon: "🔥" },
    { href: `${base}/reminders`, label: t("reminders"), icon: "🔔" },
    { href: `${base}/calendar`, label: t("calendar"), icon: "🗓️" },
    { href: `${base}/review`, label: t("review"), icon: "📝" },
    { href: `${base}/places`, label: t("places"), icon: "📍" },
  ];
  return (
    <nav aria-label={t("label")} className="mb-5 flex max-w-full overflow-x-auto rounded-full w-fit border border-white/10 bg-white/[0.04] p-1 text-sm">
      {tabs.map((tab) => {
        const active = tab.href === base ? pathname === base : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={`${tab.href}${demo}`}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 transition-colors ${active ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}
          >
            <span aria-hidden>{tab.icon} </span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PlannerTabs() {
  return (
    <Suspense fallback={null}>
      <Tabs />
    </Suspense>
  );
}
