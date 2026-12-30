import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { buildDemoRoutines } from "@/features/routine/demo-data";
import { RoutineBoard } from "@/features/routine/components/RoutineBoard";
import { readRoutines } from "@/features/routine/read-routine";
import { localToday } from "@/features/sport/get-sport-data";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PlannerRoutinePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("planner.routine");
  const tp = await getTranslations("planner");
  const tc = await getTranslations("common");
  const base = `/${locale}/planner/routine`;
  const today = localToday();

  const preview = !demo && isLocalPreviewMode();
  const data = demo ? buildDemoRoutines(today) : preview ? null : await readRoutines(today);
  const active = data ? data.routines.filter((r) => !r.archived).length : 0;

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
        headline={data ? t("headline", { count: active }) : t("title")}
        accent={data ? t("headlineAccent") : undefined}
        sub={`${tc("source")}: ${demo ? tp("sourceDemo") : t("sourceLocal")}`}
      />
      {!data ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{preview ? tp("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{tp("openDemo")}</a>
        </div>
      ) : (
        <RoutineBoard routines={data.routines} checkins={data.checkins} today={today} editable={!demo} sourceLabel={demo ? tp("sourceDemo") : t("sourceLocal")} />
      )}
    </div>
  );
}
