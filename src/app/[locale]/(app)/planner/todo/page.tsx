import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { buildDemoTodos } from "@/features/planner/demo-data";
import { readGoals } from "@/features/goals/read-goals";
import { buildDemoGoals } from "@/features/goals/demo-data";
import { readTodos } from "@/features/planner/read-todos";
import { TodoBoard } from "@/features/planner/components/TodoBoard";
import { localToday } from "@/features/sport/get-sport-data";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PlannerTodoPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("planner");
  const tc = await getTranslations("common");
  const base = `/${locale}/planner/todo`;
  const today = localToday();

  // Local preview has no owner session, so RLS-protected data is unavailable.
  const live = !demo && !isLocalPreviewMode() ? await readTodos() : null;
  const unavailable = !demo && live === null;
  const allGoals = demo ? buildDemoGoals(today) : live ? ((await readGoals()) ?? []) : [];
  const goals = allGoals.filter((g) => g.status === "active").map((g) => ({ id: g.id, title: g.title }));

  const items = demo ? buildDemoTodos(today) : (live ?? []);
  const open = items.filter((i) => i.status !== "done").length;

  return (
    <div>
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{t("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">
            {t("exitDemo")}
          </a>
        </div>
      ) : null}
      <PageHero
        eyebrow={t("eyebrow")}
        headline={unavailable ? t("title") : t("headline", { count: open })}
        accent={unavailable ? undefined : t("headlineAccent")}
        sub={`${tc("source")}: ${demo ? t("sourceDemo") : t("sourceLocal")}`}
      />
      {unavailable ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{isLocalPreviewMode() ? t("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">
            {t("openDemo")}
          </a>
        </div>
      ) : (
        <TodoBoard items={items} goals={goals} today={today} editable={!demo} />
      )}
    </div>
  );
}
