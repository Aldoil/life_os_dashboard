import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { goalProgressMap, isCurrent } from "@/features/goals/goals";
import { buildDemoHabits } from "@/features/habits/demo-data";
import { checkinMap, dueToday } from "@/features/habits/habits";
import { readHabits } from "@/features/habits/read-habits";
import { buildDemoRoutines } from "@/features/routine/demo-data";
import { RoutineToday } from "@/features/routine/components/RoutineToday";
import { readRoutines } from "@/features/routine/read-routine";
import { buildDemoReminders } from "@/features/reminders/demo-data";
import { readReminders } from "@/features/reminders/read-reminders";
import { remindersForToday } from "@/features/reminders/reminders";
import { loadPlannerData } from "@/features/planner/load-planner-data";
import { sportLink } from "@/features/planner/sport-events";
import { TodayView, type TodaySportSummary } from "@/features/planner/components/TodayView";
import { localToday } from "@/features/sport/get-sport-data";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PlannerTodayPage({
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
  const tt = await getTranslations("planner.today");
  const tc = await getTranslations("common");
  const base = `/${locale}/planner`;
  const demoQuery = demo ? "?demo=1" : "";
  const today = localToday();

  const data = await loadPlannerData({ demo, locale, today });

  const sportBase = `/${locale}/sport`;
  const summary: TodaySportSummary = { nextRace: null, lastActivity: null };
  if (data.state === "ok" && data.sport) {
    const race = data.sport.races.filter((r) => r.raceDate >= today).sort((a, b) => a.raceDate.localeCompare(b.raceDate))[0];
    if (race) {
      summary.nextRace = { title: race.title, date: race.raceDate, href: sportLink(sportBase, demo, { view: "races" }) };
    }
    const last = data.sport.activities.filter((a) => a.localDate <= today).sort((a, b) => b.startAt.localeCompare(a.startAt))[0];
    if (last) {
      summary.lastActivity = { title: last.title, date: last.localDate, href: sportLink(sportBase, demo, { view: "activities", activity: last.id }) };
    }
  }

  const currentGoals =
    data.state === "ok" ? (data.goals ?? []).filter((g) => g.status === "active" && isCurrent(g, today)) : [];
  const goalProgress =
    data.state === "ok"
      ? goalProgressMap(currentGoals, { activities: data.sport ? data.sport.activities : null, todos: data.todos })
      : {};

  const habitData = demo ? buildDemoHabits(today) : data.state === "ok" ? await readHabits(today) : null;
  const habitsDue = habitData ? dueToday(habitData.habits, checkinMap(habitData.checkins, today), today) : [];
  const routineData = demo ? buildDemoRoutines(today) : data.state === "ok" ? await readRoutines(today) : null;
  const reminderData = demo ? buildDemoReminders(new Date()) : data.state === "ok" ? await readReminders() : null;
  const todayReminders = reminderData ? remindersForToday(reminderData, today) : [];

  return (
    <div>
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{t("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{t("exitDemo")}</a>
        </div>
      ) : null}
      <PageHero
        eyebrow={tt("eyebrow")}
        headline={tt("headline")}
        accent={tt("headlineAccent")}
        sub={`${tc("source")}: ${demo ? t("sourceDemo") : tt("source")}`}
      />
      {data.state === "unavailable" ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{data.preview ? t("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{t("openDemo")}</a>
        </div>
      ) : (
        <>
        <div className="mb-4">
          <RoutineToday routines={routineData?.routines ?? null} checkins={routineData?.checkins ?? []} today={today} editable={!demo} href={`${base}/routine${demoQuery}`} sourceLabel={demo ? t("sourceDemo") : tt("source")} />
        </div>
        <TodayView
          todos={data.todos}
          events={data.events}
          sport={summary}
          goals={currentGoals}
          habits={habitsDue}
          habitsAvailable={habitData !== null}
          habitsHref={`${base}/habits${demoQuery}`}
          reminders={todayReminders}
          remindersAvailable={reminderData !== null}
          remindersHref={`${base}/reminders${demoQuery}`}
          goalProgress={goalProgress}
          goalsAvailable={data.goals !== null}
          goalsHref={`${base}/goals${demoQuery}`}
          sportAvailable={data.sport !== null}
          today={today}
          editable={!demo}
          todoHref={`${base}/todo${demoQuery}`}
          calendarHref={`${base}/calendar${demoQuery}`}
          sourceLabel={demo ? t("sourceDemo") : tt("source")}
        />
        </>
      )}
    </div>
  );
}
