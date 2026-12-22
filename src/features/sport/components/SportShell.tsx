import { getTranslations } from "next-intl/server";

export const SPORT_VIEWS = [
  "overview",
  "activities",
  "recovery",
  "analytics",
  "races",
] as const;
export type SportView = (typeof SPORT_VIEWS)[number];

export function parseView(value: string | undefined): SportView {
  return SPORT_VIEWS.find((view) => view === value) ?? "overview";
}

/** The glass backdrop is app-wide now; the canvas only constrains width. */
export function SportCanvas({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-7xl">{children}</div>;
}

export async function SportTabs({
  active,
  href,
}: {
  active: SportView;
  href: (params: Record<string, string>) => string;
}) {
  const t = await getTranslations("sport");
  return (
    <nav
      aria-label={t("tabsLabel")}
      className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/20 p-1"
    >
      {SPORT_VIEWS.map((view) => (
        <a
          key={view}
          href={href({ view })}
          aria-current={active === view ? "page" : undefined}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors ${
            active === view
              ? "bg-white/90 font-medium text-slate-900"
              : "text-foreground/70 hover:text-foreground"
          }`}
        >
          {t(`tabs.${view}`)}
        </a>
      ))}
    </nav>
  );
}

export async function DemoBanner({ exitHref }: { exitHref: string }) {
  const t = await getTranslations("sport");
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning"
    >
      <span>{t("demoBanner")}</span>
      <a href={exitHref} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">
        {t("exitDemo")}
      </a>
    </div>
  );
}

export async function NotConnected({ demoHref }: { demoHref: string }) {
  const t = await getTranslations("sport");
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 py-10 text-center">
      <span className="text-5xl" aria-hidden>
        ⌚
      </span>
      <h1 className="text-3xl font-semibold tracking-tight">{t("notConnectedTitle")}</h1>
      <p className="text-sm leading-relaxed text-foreground/65">{t("notConnectedBody")}</p>
      <ul className="mx-auto max-w-md space-y-1.5 text-left text-xs text-foreground/50">
        <li>• {t("notConnectedStep1")}</li>
        <li>• {t("notConnectedStep2")}</li>
        <li>• {t("notConnectedStep3")}</li>
      </ul>
      <a
        href={demoHref}
        className="mx-auto mt-2 rounded-full bg-white/90 px-6 py-2.5 text-sm font-medium text-slate-900 hover:bg-white"
      >
        {t("openDemo")}
      </a>
      <p className="text-xs text-foreground/40">{t("demoExplain")}</p>
    </div>
  );
}
