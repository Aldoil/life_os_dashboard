import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { GoalsBoard } from "@/features/goals/components/GoalsBoard";
import { goalProgressMap } from "@/features/goals/goals";
import { loadPlannerData } from "@/features/planner/load-planner-data";
import { localToday } from "@/features/sport/get-sport-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PlannerGoalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("planner.goals");
  const tp = await getTranslations("planner");
  const tc = await getTranslations("common");
  const base = `/${locale}/planner/goals`;
  const today = localToday();

  const data = await loadPlannerData({ demo, locale, today });
  const failed = data.state === "ok" && data.goals === null;
  const goals = data.state === "ok" ? (data.goals ?? []) : [];
  const progress =
    data.state === "ok"
      ? goalProgressMap(goals, { activities: data.sport ? data.sport.activities : null, todos: data.todos })
      : {};
  const active = goals.filter((g) => g.status === "active").length;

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
        headline={data.state === "ok" && !failed ? t("headline", { count: active }) : t("title")}
        accent={data.state === "ok" && !failed ? t("headlineAccent") : undefined}
        sub={`${tc("source")}: ${demo ? tp("sourceDemo") : t("sourceLocal")}`}
      />
      {data.state === "unavailable" || failed ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{data.state === "unavailable" && data.preview ? tp("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{tp("openDemo")}</a>
        </div>
      ) : (
        <>
          {data.state === "ok" && data.sport === null ? (
            <p role="status" className="mb-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">{t("sportUnavailable")}</p>
          ) : null}
          <GoalsBoard goals={goals} progress={progress} today={today} editable={!demo} sourceLabel={demo ? tp("sourceDemo") : t("sourceLocal")} />
        </>
      )}
    </div>
  );
}
