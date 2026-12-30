import { getTranslations } from "next-intl/server";
import { BigNumber, GlassCard, PageHero } from "@/components/ui/glass";
import { buildDemoHabits } from "@/features/habits/demo-data";
import { readHabits } from "@/features/habits/read-habits";
import { goalProgressMap } from "@/features/goals/goals";
import { loadPlannerData } from "@/features/planner/load-planner-data";
import { ReviewGoals } from "@/features/review/components/ReviewGoals";
import { WeeklyNote } from "@/features/review/components/WeeklyNote";
import { readWeeklyNote } from "@/features/review/read-note";
import { buildWeeklyReview } from "@/features/review/review";
import { addDays, weekStartOf } from "@/features/sport/calculations";
import { formatDate, formatDuration, formatKm } from "@/features/sport/format";
import { localToday } from "@/features/sport/get-sport-data";
import { isValidIsoDate } from "@/lib/dates";
import { todoLabel } from "@/features/planner/todos";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PlannerReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = first(query.demo) === "1";
  const t = await getTranslations("planner.review");
  const tp = await getTranslations("planner");
  const tc = await getTranslations("common");
  const today = localToday();
  const requested = first(query.week);
  const anchor = requested && isValidIsoDate(requested) ? requested : today;
  const weekStart = weekStartOf(anchor);
  const demoQuery = demo ? "&demo=1" : "";
  const base = `/${locale}/planner/review`;
  const link = (week: string) => `${base}?week=${week}${demoQuery}`;

  const data = await loadPlannerData({ demo, locale, today, rangeFrom: weekStart });
  const habitData = demo ? buildDemoHabits(today) : data.state === "ok" ? await readHabits(today) : null;
  const noteResult = demo ? ({ ok: true, body: null } as const) : data.state === "ok" ? await readWeeklyNote(weekStart) : ({ ok: false } as const);

  const header = (
    <>
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{tp("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{tp("exitDemo")}</a>
        </div>
      ) : null}
    </>
  );

  if (data.state === "unavailable") {
    return (
      <div>
        {header}
        <PageHero eyebrow={t("eyebrow")} headline={t("title")} sub={`${tc("source")}: ${t("sourceLocal")}`} />
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{data.preview ? tp("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{tp("openDemo")}</a>
        </div>
      </div>
    );
  }

  const goals = data.goals ?? [];
  const progress = goalProgressMap(goals, { activities: data.sport ? data.sport.activities : null, todos: data.todos });
  const review = buildWeeklyReview({
    weekStart,
    today,
    todos: data.todos,
    goals,
    goalProgress: progress,
    activities: data.sport ? data.sport.activities : null,
    habits: habitData?.habits ?? [],
    checkins: habitData?.checkins ?? [],
    events: data.events,
  });
  const range = `${formatDate(review.weekStart, locale, "short")} – ${formatDate(review.weekEnd, locale, "long")}`;
  const sourceLabel = demo ? tp("sourceDemo") : t("sourceLocal");
  const footer = `${sourceLabel} · ${t("freshness")}`;
  const nav = "rounded-full border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10";
  const empty = (text: string) => <p className="text-sm text-foreground/55">{text}</p>;

  return (
    <div>
      {header}
      <PageHero eyebrow={t("eyebrow")} headline={t("headline")} accent={range} sub={`${tc("source")}: ${sourceLabel}`} />
      <nav aria-label={t("weekNav")} className="mb-4 flex flex-wrap items-center gap-2">
        <a href={link(addDays(review.weekStart, -7))} className={nav}>‹ {t("prevWeek")}</a>
        <a href={link(today)} className={nav}>{t("thisWeek")}</a>
        <a href={link(addDays(review.weekStart, 7))} className={nav}>{t("nextWeek")} ›</a>
      </nav>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard title={t("tasks")} badge={String(review.tasks.completed.length)} footer={`${footer} · ${t("tasksRule")}`}>
          {review.tasks.completed.length === 0 ? empty(t("tasksEmpty")) : (
            <ul className="flex flex-col gap-1 text-sm">
              {review.tasks.completed.map((todo) => <li key={todo.id}>✓ {todoLabel(todo)}</li>)}
            </ul>
          )}
          {review.tasks.stillOpen.length > 0 ? (
            <div className="mt-3">
              <p className="text-[11px] uppercase tracking-wider text-foreground/45">{t("stillOpen", { count: review.tasks.stillOpen.length })}</p>
              <ul className="mt-1 flex flex-col gap-1 text-sm text-foreground/70">
                {review.tasks.stillOpen.map((todo) => <li key={todo.id}>○ {todoLabel(todo)} · {formatDate(todo.dueDate!, locale, "short")}</li>)}
              </ul>
            </div>
          ) : null}
        </GlassCard>

        <GlassCard title={t("training")} footer={`${t("trainingSource")} · ${t("trainingRule")}`}>
          {review.training === null ? empty(t("trainingUnavailable")) : (
            <div className="grid grid-cols-3 gap-3">
              <BigNumber value={String(review.training.count)} sub={t("workouts")} />
              <BigNumber value={formatDuration(review.training.durationSec)} sub={t("duration")} />
              <BigNumber value={formatKm(review.training.runningDistanceM)} unit="km" sub={t("running")} />
            </div>
          )}
        </GlassCard>

        <GlassCard title={t("goals")} footer={`${footer} · ${t("goalsRule")}`}>
          {data.goals === null ? empty(t("goalsUnavailable")) : review.goals.length === 0 ? empty(t("goalsEmpty")) : <ReviewGoals goals={review.goals} />}
        </GlassCard>

        <GlassCard title={t("habits")} footer={`${footer} · ${t("habitsRule")}`}>
          {habitData === null ? empty(t("habitsUnavailable")) : review.habits.length === 0 ? empty(t("habitsEmpty")) : (
            <ul className="flex flex-col gap-1 text-sm">
              {review.habits.map(({ habit, count, goal, met }) => (
                <li key={habit.id}>{met ? "✓" : "○"} {habit.title} <span className="tabular-nums text-foreground/60">· {count}/{goal}</span></li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard title={t("upcoming")} badge={`${formatDate(review.upcomingFrom, locale, "short")} – ${formatDate(review.upcomingTo, locale, "short")}`} footer={`${footer} · ${t("upcomingRule")}`}>
          {review.upcoming.length === 0 ? empty(t("upcomingEmpty")) : (
            <ul className="flex flex-col gap-1 text-sm">
              {review.upcoming.slice(0, 12).map((e) => (
                <li key={e.id} className="flex gap-2">
                  <span className="w-28 shrink-0 tabular-nums text-foreground/60">{formatDate(e.date, locale, "short")}{e.startTime ? ` ${e.startTime}` : ""}</span>
                  {e.href ? <a href={e.href} className="hover:underline">{e.title}</a> : <span>{e.title}</span>}
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard title={t("notes")} footer={`${sourceLabel} · ${t("notesRule")}`}>
          {noteResult.ok ? (
            <WeeklyNote key={weekStart} weekStart={weekStart} initial={noteResult.body ?? ""} editable={!demo} />
          ) : empty(t("noteLoadError"))}
        </GlassCard>
      </div>
    </div>
  );
}
