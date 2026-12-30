import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { PlannerCalendar } from "@/features/planner/components/PlannerCalendar";
import { loadPlannerData } from "@/features/planner/load-planner-data";
import { localToday } from "@/features/sport/get-sport-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PlannerCalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("planner.calendar");
  const tp = await getTranslations("planner");
  const tc = await getTranslations("common");
  const base = `/${locale}/planner/calendar`;
  const today = localToday();

  const data = await loadPlannerData({ demo, locale, today });

  return (
    <div>
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{tp("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{tp("exitDemo")}</a>
        </div>
      ) : null}
      <PageHero
        eyebrow={t("eyebrow")}
        headline={t("headline")}
        accent={t("headlineAccent")}
        sub={`${tc("source")}: ${demo ? tp("sourceDemo") : t("sourceAll")}`}
      />
      {data.state === "unavailable" ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{data.preview ? tp("previewUnavailable") : tp("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{tp("openDemo")}</a>
        </div>
      ) : (
        <>
          {data.sport === null ? (
            <p role="status" className="mb-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">{t("sportUnavailable")}</p>
          ) : null}
          <PlannerCalendar events={data.events} today={today} editable={!demo} />
          <section className="mt-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-sm text-foreground/65 backdrop-blur-md" aria-label={t("externalTitle")}>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("externalTitle")}</h2>
            <p className="mt-2">{t("externalBody")}</p>
            <p className="mt-2 text-[11px] text-foreground/45">{t("footer")}</p>
          </section>
        </>
      )}
    </div>
  );
}
