import { getTranslations } from "next-intl/server";
import {
  addDays,
  averageOf,
  bodyBatteryEdges,
  averageWeeklyHours,
  activityKind,
  compareByKind,
  kindStats,
  daysUntil,
  hoursByMonth,
  hoursByMonthAndKind,
  calendarDays,
  lastNDays,
  latestHealth,
  inPeriod,
  last12Period,
  longestStreak,
  periodMonths,
  yearPeriod,
  minutesPerDay,
  monthWeeks,
  nextRace,
  parseMonth,
  shiftMonth,
  raceTarget,
  paceSecPerKm,
  summarizeRange,
  weekStartOf,
  weightedPaceSecPerKm,
} from "../calculations";
import {
  EMPTY,
  formatTarget,
  formatDate,
  formatDuration,
  formatHours,
  formatKm,
  formatPace,
  formatWeekday,
} from "../format";
import type { Activity, HealthDay, SportDataset } from "../types";
import { PageHero } from "@/components/ui/glass";
import { kindEmoji } from "../sport-icons";
import { ActivityCalendar, type CalendarDay } from "./ActivityCalendar";
import { MonthSummary, type MonthKind } from "./MonthSummary";
import { DeleteRaceButton, EditRaceButton, RaceForm } from "./RaceControls";
import { ReadinessCard } from "./ReadinessCard";
import { StepsCard } from "./StepsCard";
import {
  BarColumns,
  BodyBatteryDays,
  CompareBars,
  BigNumber,
  GlassCard,
  HBars,
  ProgressRing,
  Sparkline,
  YearHeatmap,
  ZoneBars,
} from "./charts";

export type SportViewProps = {
  data: SportDataset;
  today: string;
  locale: string;
  /** Builds a link that preserves the demo flag. */
  href: (params: Record<string, string>) => string;
  selectedActivityId?: string;
  selectedKind?: string;
  /** Analytics window: "last12" (default) or a year such as "2026". */
  selectedPeriod?: string;
  /** Activities view: "list" (default) or "calendar". */
  activityMode?: string;
  /** Calendar month as YYYY-MM and pinned day as YYYY-MM-DD (both validated here). */
  calendarMonth?: string;
  calendarDay?: string;
  /** Live mode only: races can be added/removed (demo data is read-only). */
  editable?: boolean;
};

async function sourceLine(data: SportDataset, locale: string) {
  const t = await getTranslations("common");
  return `${t("source")}: ${data.provenance.source} · ${formatDate(
    data.provenance.asOf.slice(0, 10),
    locale,
  )}`;
}

function kindLabel(t: Translator, key: string) {
  if (t.has(`sports.${key}` as never)) return t(`sports.${key}` as never);
  if (t.has(`kinds.${key}` as never)) return t(`kinds.${key}` as never);
  return humanizeType(key);
}

function humanizeType(typeKey: string) {
  const text = typeKey.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function localTime(iso: string | null, locale: string) {
  if (!iso) return null;
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Europe/Warsaw",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

const SLEEP_PHASES = [
  { key: "deep", color: "#38bdf8" },
  { key: "rem", color: "#a78bfa" },
  { key: "light", color: "#e5e7eb" },
] as const;

type Translator = Awaited<ReturnType<typeof getTranslations<"sport">>>;

/** Stacked sleep bar; phases are shown only when all three are known. */
function sleepBar(
  day: HealthDay | null,
  date: string,
  today: string,
  locale: string,
  t: Translator,
) {
  const total = day?.sleepSec != null ? day.sleepSec / 3600 : null;
  const parts = [day?.deepSec, day?.remSec, day?.lightSec];
  const phasesKnown = parts.every((p) => p != null);
  const details: string[] = [];
  if (day?.sleepScore != null) details.push(t("score", { score: day.sleepScore }));
  if (total != null && !phasesKnown) details.push(t("noPhases"));
  return {
    label: formatWeekday(date, locale),
    title: formatDate(date, locale, "long"),
    value: total,
    highlight: date === today,
    segments:
      total != null && phasesKnown
        ? SLEEP_PHASES.map((p, i) => ({
            key: p.key,
            label: t(`phase.${p.key}`),
            value: parts[i]! / 3600,
            color: p.color,
          }))
        : undefined,
    details,
  };
}

export async function OverviewView({ data, today, locale }: SportViewProps) {
  const t = await getTranslations("sport");
  const source = await sourceLine(data, locale);
  const ws = weekStartOf(today);
  const week = summarizeRange(data.activities, ws, addDays(ws, 7));
  const avg4 = averageWeeklyHours(data.activities, today, 4, data.coverageFrom);
  const bySport = compareByKind(data.activities, [{ from: ws, toExclusive: addDays(ws, 7) }]);
  const health = latestHealth(data.health);
  const last28 = lastNDays(data.health, today, 28);
  const last7Dates = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const sleepBars = last7Dates.map((date) => {
    const day = data.health.find((h) => h.localDate === date) ?? null;
    return sleepBar(day, date, today, locale, t);
  });
  const series28 = calendarDays(data.health, today, 28);
  const dates28 = series28.map((d) => formatDate(d.date, locale, "long"));
  const sleepLegend = SLEEP_PHASES.map((p) => ({ label: t(`phase.${p.key}`), color: p.color }));
  const hrv = averageOf(last28.map((h) => h.hrvMs));
  const race = nextRace(data.races, today);
  const raceDays = race ? daysUntil(race.raceDate, today) : null;
  const sleepSeconds = health?.sleepSec ?? null;

  return (
    <>
      <PageHero
        eyebrow={t("overviewEyebrow")}
        headline={t("weekHeadline", { count: week.count })}
        accent={t("weekHeadlineAccent", {
          hours: formatHours(week.elapsedCoverage.known ? week.elapsedSec / 3600 : null),
        })}
        sub={source}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <GlassCard title={t("thisWeek")} badge={t("mondayStart")}>
          <BigNumber
            value={formatHours(week.elapsedCoverage.known ? week.elapsedSec / 3600 : null)}
            unit="h"
            sub={t("weekDetail", {
              count: week.count,
              km: formatKm(week.distanceCoverage.known ? week.distanceM : null),
            })}
          />
          <p className="mt-4 text-xs text-foreground/55">
            {avg4.hours == null
              ? t("avgUnavailable")
              : t("avg4", {
                  hours: formatHours(avg4.hours),
                  used: avg4.weeksUsed,
                  requested: avg4.weeksRequested,
                })}
          </p>
          {week.elapsedCoverage.known < week.elapsedCoverage.total ? (
            <p className="mt-1 text-xs text-warning">{t("incompleteCoverage")}</p>
          ) : null}
        </GlassCard>

        <GlassCard title={t("sleep")} badge={health?.sleepScore != null ? t("score", { score: health.sleepScore }) : null} footer={source}>
          <ProgressRing
            fraction={sleepSeconds != null ? sleepSeconds / (8 * 3600) : null}
            center={sleepSeconds != null ? formatDuration(sleepSeconds) : EMPTY}
            caption={t("asleep")}
            label={t("sleep")}
            segments={
              health?.sleepSec != null && health.deepSec != null && health.remSec != null && health.lightSec != null
                ? SLEEP_PHASES.map((p) => ({
                    fraction: ((p.key === "deep" ? health.deepSec : p.key === "rem" ? health.remSec : health.lightSec) ?? 0) / (8 * 3600),
                    color: p.color,
                  }))
                : undefined
            }
          />
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] text-foreground/55">
            {(
              [
                ["deep", health?.deepSec ?? null],
                ["rem", health?.remSec ?? null],
                ["light", health?.lightSec ?? null],
              ] as const
            ).map(([key, sec]) => (
              <div key={key}>
                <dt className="flex items-center justify-center gap-1.5">
                  <span
                    aria-hidden
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: SLEEP_PHASES.find((p) => p.key === key)!.color }}
                  />
                  {t(`phase.${key}`)}
                </dt>
                <dd className="text-sm text-foreground/85">{formatDuration(sec)}</dd>
              </div>
            ))}
          </dl>
        </GlassCard>

        <GlassCard
          title={t("hrv")}
          badge={hrv.n ? t("avgN", { n: hrv.n }) : null}
          footer={source}
        >
          <BigNumber
            value={health?.hrvMs != null ? String(health.hrvMs) : EMPTY}
            unit="ms"
            sub={
              hrv.value != null
                ? t("hrvBaseline", { value: Math.round(hrv.value), n: hrv.n })
                : t("noMeasurement")
            }
          />
          <div className="mt-3">
            <Sparkline
              values={series28.map((d) => d.day?.hrvMs ?? null)}
              labels={dates28}
              unit="ms"
              missingLabel={t("noMeasurement")}
              baseline={hrv.value}
              label={t("hrvTrend")}
            />
          </div>
        </GlassCard>

        <GlassCard title={t("bodyBattery")} footer={source}>
          <BigNumber
            value={health?.bodyBatteryLatest != null ? String(health.bodyBatteryLatest) : EMPTY}
            sub={
              health?.bodyBatteryAt
                ? t("observedAt", { time: localTime(health.bodyBatteryAt, locale) ?? EMPTY })
                : t("noMeasurement")
            }
          />
          <div className="mt-3">
            <Sparkline
              values={series28.map((d) => d.day?.bodyBatteryLatest ?? null)}
              labels={dates28}
              missingLabel={t("noMeasurement")}
              label={t("bodyBatteryTrend")}
            />
          </div>
        </GlassCard>

        <GlassCard title={t("sleep7")} badge={t("hoursUnit")} className="md:col-span-2" footer={source}>
          <BarColumns items={sleepBars} unit="h" kind="hours" legend={sleepLegend} missingLabel={t("noMeasurement")} />
        </GlassCard>

        <ReadinessCard health={data.health} activities={data.activities} today={today} coverageFrom={data.coverageFrom} footer={source} className="md:col-span-2" />
        <StepsCard health={data.health} today={today} locale={locale} footer={source} className="md:col-span-2" />

        <GlassCard title={t("restingHr")} footer={source}>
          <BigNumber
            value={health?.restingHr != null ? String(health.restingHr) : EMPTY}
            unit="bpm"
          />
          <div className="mt-3">
            <Sparkline
              values={series28.map((d) => d.day?.restingHr ?? null)}
              labels={dates28}
              unit="bpm"
              missingLabel={t("noMeasurement")}
              color="#ff7a45"
              label={t("restingHrTrend")}
            />
          </div>
        </GlassCard>

        <GlassCard title={t("nextRace")} badge={race ? formatDate(race.raceDate, locale) : null}>
          {race ? (
            <>
              <BigNumber
                value={raceDays == null ? EMPTY : String(raceDays)}
                unit={t("daysUnit")}
                sub={raceDays === 0 ? t("raceToday") : null}
              />
              <p className="mt-3 text-sm text-foreground/85">{race.title}</p>
              <p className="text-xs text-foreground/50">
                {[race.location, race.distanceM ? `${formatKm(race.distanceM)} km` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          ) : (
            <p className="text-sm text-foreground/55">{t("noRace")}</p>
          )}
        </GlassCard>

        <GlassCard title={t("bySportWeek")} className="md:col-span-2">
          {bySport.length ? (
            <HBars
              items={bySport.map((s) => ({
                label: kindLabel(t, s.key),
                value: s.elapsedSec[0]!,
                display: formatDuration(s.elapsedSec[0]!),
              }))}
            />
          ) : (
            <p className="text-sm text-foreground/55">{t("noActivitiesWeek")}</p>
          )}
        </GlassCard>

        <GlassCard title={t("vo2max")} className="md:col-span-1">
          <BigNumber
            value={data.vo2max.running ? String(data.vo2max.running.value) : EMPTY}
            sub={t("vo2Running")}
          />
          <p className="mt-3 text-xs text-foreground/50">
            {t("vo2Cycling")}: {data.vo2max.cycling ? data.vo2max.cycling.value : t("unavailable")}
          </p>
        </GlassCard>
      </div>
    </>
  );
}

function ActivityRow({
  activity,
  active,
  href,
  locale,
  sportLabel,
}: {
  activity: Activity;
  active: boolean;
  href: string;
  locale: string;
  sportLabel: string;
}) {
  const pace =
    activity.sport === "running" || activity.sport === "trail_running"
      ? paceSecPerKm(activity.movingSec, activity.distanceM)
      : null;
  return (
    <li>
      <a
        href={href}
        aria-current={active ? "true" : undefined}
        className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 transition-colors ${
          active ? "bg-white/15" : "hover:bg-white/[0.07]"
        }`}
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{activity.title}</span>
          <span className="block text-xs text-foreground/50">
            {formatDate(activity.localDate, locale)} · {sportLabel}
          </span>
        </span>
        <span className="shrink-0 text-right text-xs tabular-nums text-foreground/70">
          <span className="block text-sm text-foreground">
            {activity.distanceM != null
              ? activity.sport === "swimming"
                ? `${activity.distanceM} m`
                : `${formatKm(activity.distanceM, 2)} km`
              : formatDuration(activity.elapsedSec)}
          </span>
          {formatDuration(activity.elapsedSec)}
          {pace != null ? ` · ${formatPace(pace)}/km` : ""}
          {activity.avgHr != null ? ` · ${activity.avgHr} bpm` : ""}
        </span>
      </a>
    </li>
  );
}

async function ActivitiesModeToggle({
  mode,
  href,
  month,
}: {
  mode: "list" | "calendar";
  href: SportViewProps["href"];
  month: string;
}) {
  const t = await getTranslations("sport");
  const items = [
    { key: "list", label: t("modeList"), link: href({ view: "activities" }) },
    { key: "calendar", label: t("modeCalendar"), link: href({ view: "activities", mode: "calendar", month }) },
  ] as const;
  return (
    <div role="group" aria-label={t("activitiesMode")} className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
      {items.map((item) => (
        <a
          key={item.key}
          href={item.link}
          aria-current={mode === item.key ? "true" : undefined}
          className={`rounded-full px-4 py-1.5 transition-colors ${
            mode === item.key ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"
          }`}
        >
          {item.label}
        </a>
      ))}
    </div>
  );
}

async function ActivitiesCalendarView({
  data,
  today,
  locale,
  href,
  calendarMonth,
  calendarDay,
}: SportViewProps) {
  const t = await getTranslations("sport");
  const source = await sourceLine(data, locale);
  const month = parseMonth(calendarMonth) ?? today.slice(0, 7);
  const weeks = monthWeeks(month);
  const byDate = new Map<string, Activity[]>();
  for (const activity of data.activities) {
    const list = byDate.get(activity.localDate) ?? [];
    list.push(activity);
    byDate.set(activity.localDate, list);
  }
  const summarize = (a: Activity) =>
    [
      formatDuration(a.elapsedSec),
      a.distanceM != null ? (a.sport === "swimming" ? `${a.distanceM} m` : `${formatKm(a.distanceM, 1)} km`) : null,
    ]
      .filter(Boolean)
      .join(" · ");
  const days: CalendarDay[][] = weeks.map((week) =>
    week.map((date) => {
      const list = (byDate.get(date) ?? []).sort((a, b) => a.startAt.localeCompare(b.startAt));
      const totalSec = list.reduce((sum, a) => sum + (a.elapsedSec ?? 0), 0);
      const km = list.reduce((sum, a) => sum + (a.sport === "swimming" ? 0 : (a.distanceM ?? 0)), 0);
      const hasTime = list.some((a) => a.elapsedSec != null);
      return {
        date,
        dayNum: Number(date.slice(8)),
        inMonth: date.startsWith(month),
        isToday: date === today,
        longDate: `${formatWeekday(date, locale)}, ${formatDate(date, locale, "long")}`,
        total: list.length
          ? [hasTime ? formatDuration(totalSec) : null, km > 0 ? `${formatKm(km, 0)} km` : null]
              .filter(Boolean)
              .join(" · ") || null
          : null,
        items: list.map((a) => {
          const kind = activityKind(a);
          return {
            id: a.id,
            title: a.title,
            emoji: kindEmoji(kind),
            sportLabel: kindLabel(t, kind),
            summary: summarize(a),
            href: href({ view: "activities", activity: a.id }),
          };
        }),
      };
    }),
  );
  const inMonthDays = days.flat().filter((d) => d.inMonth && d.items.length > 0);
  const monthCount = inMonthDays.reduce((sum, d) => sum + d.items.length, 0);
  const monthRange = { from: `${month}-01`, toExclusive: `${shiftMonth(month, 1)}-01` };
  const monthActivities = data.activities.filter(
    (a) => a.localDate >= monthRange.from && a.localDate < monthRange.toExclusive,
  );
  const monthKindData: MonthKind[] = compareByKind(data.activities, [monthRange])
    .filter((row) => row.counts[0]! > 0)
    .map((row) => {
      const list = monthActivities.filter((a) => activityKind(a) === row.key);
      // Strength has no meaningful distance (same rule as summarizeRange).
      const withDistance = list.filter((a) => a.sport !== "strength" && a.distanceM != null);
      const withElevation = list.filter((a) => a.elevationGainM != null);
      return {
        key: row.key,
        label: kindLabel(t, row.key),
        emoji: kindEmoji(row.key),
        count: list.length,
        elapsedSec: row.elapsedSec[0]!,
        elapsedKnown: list.filter((a) => a.elapsedSec != null).length,
        distanceM: withDistance.reduce((sum, a) => sum + (a.distanceM ?? 0), 0),
        distanceKnown: withDistance.length,
        elevationM: withElevation.reduce((sum, a) => sum + (a.elevationGainM ?? 0), 0),
        elevationKnown: withElevation.length,
        dates: [...new Set(list.map((a) => a.localDate))],
      };
    });
  const initial =
    calendarDay && days.flat().some((d) => d.date === calendarDay)
      ? calendarDay
      : days.flat().some((d) => d.date === today)
        ? today
        : null;
  const monthTitle = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
  const weekdays = weeks[0]!.map((date) => formatWeekday(date, locale));
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const navClass =
    "inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-lg hover:bg-white/10";

  return (
    <>
      <PageHero
        eyebrow={t("activitiesEyebrow")}
        headline={t("calendarHeadline", { count: monthCount })}
        accent={t("calendarHeadlineAccent")}
        sub={source}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActivitiesModeToggle mode="calendar" href={href} month={month} />
        <div className="flex items-center gap-2">
          <a href={href({ view: "activities", mode: "calendar", month: prev })} aria-label={t("prevMonth")} className={navClass}>
            ‹
          </a>
          <span className="min-w-36 text-center text-sm capitalize">{monthTitle}</span>
          <a href={href({ view: "activities", mode: "calendar", month: next })} aria-label={t("nextMonth")} className={navClass}>
            ›
          </a>
          {month !== today.slice(0, 7) ? (
            <a href={href({ view: "activities", mode: "calendar" })} className="rounded-full border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10">
              {t("thisMonth")}
            </a>
          ) : null}
        </div>
      </div>
      <GlassCard title={monthTitle} badge={t("calendarBadge")} footer={source}>
        <ActivityCalendar
          key={month}
          weeks={days}
          weekdays={weekdays}
          initialDate={initial}
          emptyDay={t("noActivitiesOnDay")}
          hint={t("calendarHint")}
        />
      </GlassCard>
      <GlassCard title={t("monthSummary")} badge={monthTitle} footer={source}>
        {monthCount > 0 ? (
          <MonthSummary
            kinds={monthKindData}
            labels={{
              sessions: t("monthSessions"),
              time: t("monthTime"),
              distance: t("monthDistance"),
              activeDays: t("monthActiveDays"),
              elevation: t("monthElevation"),
              bySport: t("monthBySport"),
              hint: t("monthFilterHint"),
              clear: t("monthFilterClear"),
              filtered: t("monthBySport"),
            }}
          />
        ) : (
          <p className="text-sm text-foreground/55">{t("noActivitiesMonth")}</p>
        )}
      </GlassCard>
    </>
  );
}

export async function ActivitiesView(props: SportViewProps) {
  if (props.activityMode === "calendar") return <ActivitiesCalendarView {...props} />;
  return <ActivitiesListView {...props} />;
}

async function ActivitiesListView({
  data,
  today,
  locale,
  href,
  selectedActivityId,
}: SportViewProps) {
  const t = await getTranslations("sport");
  const source = await sourceLine(data, locale);
  const from = addDays(today, -27);
  const recent = data.activities
    .filter((a) => a.localDate >= addDays(today, -89))
    .sort((a, b) => b.startAt.localeCompare(a.startAt))
    .slice(0, 40);
  const windowSummary = summarizeRange(data.activities, from, addDays(today, 1));
  const selected =
    recent.find((a) => a.id === selectedActivityId) ?? recent[0] ?? null;
  const isRun =
    selected?.sport === "running" || selected?.sport === "trail_running";
  // Trend across the latest activities of the same sport (chronological).
  const sameSport = selected
    ? data.activities
        .filter((a) => activityKind(a) === activityKind(selected) && a.startAt <= selected.startAt)
        .sort((a, b) => a.startAt.localeCompare(b.startAt))
        .slice(-12)
    : [];
  const trendValues = sameSport.map((a) =>
    isRun ? paceSecPerKm(a.movingSec, a.distanceM) : a.avgHr,
  );
  const pace = selected
    ? selected.sport === "running" || selected.sport === "trail_running"
      ? paceSecPerKm(selected.movingSec, selected.distanceM)
      : null
    : null;

  return (
    <>
      <PageHero
        eyebrow={t("activitiesEyebrow")}
        headline={t("activitiesHeadline", { count: windowSummary.count })}
        accent={t("activitiesHeadlineAccent")}
        sub={source}
      />
      <ActivitiesModeToggle mode="list" href={href} month={today.slice(0, 7)} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(320px,380px)_1fr]">
        <GlassCard title={t("recent")} badge={t("last90")} className="max-h-[720px]">
          <ul className="-mx-2 max-h-[620px] space-y-0.5 overflow-y-auto pr-1">
            {recent.map((activity) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                active={selected?.id === activity.id}
                href={href({ view: "activities", activity: activity.id })}
                locale={locale}
                sportLabel={kindLabel(t, activityKind(activity))}
              />
            ))}
          </ul>
        </GlassCard>

        {selected ? (
          <div className="flex flex-col gap-4">
            <GlassCard
              title={selected.title}
              badge={formatDate(selected.localDate, locale, "long")}
              footer={source}
            >
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                {[
                  [t("distance"), selected.distanceM != null ? (selected.sport === "swimming" ? `${selected.distanceM} m` : `${formatKm(selected.distanceM, 2)} km`) : EMPTY],
                  [t("elapsed"), formatDuration(selected.elapsedSec)],
                  [t("moving"), formatDuration(selected.movingSec)],
                  [t("pace"), pace != null ? `${formatPace(pace)} /km` : EMPTY],
                  [t("avgHr"), selected.avgHr != null ? `${selected.avgHr} bpm` : EMPTY],
                  [t("maxHr"), selected.maxHr != null ? `${selected.maxHr} bpm` : EMPTY],
                  [t("elevation"), selected.elevationGainM != null ? `${selected.elevationGainM.toFixed(2)} m` : EMPTY],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{label}</dt>
                    <dd className="mt-0.5 text-xl font-light tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </GlassCard>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <GlassCard title={t("effort")} footer={source}>
                <dl className="grid grid-cols-2 gap-4">
                  {[
                    [t("trainingEffect"), selected.trainingEffectAerobic != null ? `${selected.trainingEffectAerobic.toFixed(1)} / ${selected.trainingEffectAnaerobic != null ? selected.trainingEffectAnaerobic.toFixed(1) : EMPTY}` : EMPTY],
                    [t("trainingLoad"), selected.trainingLoad != null ? String(Math.round(selected.trainingLoad)) : EMPTY],
                    [t("avgPower"), selected.avgPowerW != null ? `${Math.round(selected.avgPowerW)} W` : EMPTY],
                    [t("activityType"), kindLabel(t, activityKind(selected))],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{label}</dt>
                      <dd className="mt-0.5 text-xl font-light tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              </GlassCard>
              <GlassCard title={t("timeInZones")} footer={t("zonesNote")}>
                {selected.zoneSec ? (
                  <ZoneBars zoneSec={selected.zoneSec} />
                ) : (
                  <p className="text-sm text-foreground/55">{t("noMeasurement")}</p>
                )}
              </GlassCard>
            </div>
            <GlassCard
              title={isRun ? t("paceTrend") : t("hrTrend")}
              badge={t("lastN", { count: sameSport.length })}
              footer={t("trendNote")}
            >
              <Sparkline
                values={trendValues}
                labels={sameSport.map((a) => `${formatDate(a.localDate, locale, "long")} · ${a.title}`)}
                kind={isRun ? "pace" : "number"}
                unit="bpm"
                missingLabel={t("noMeasurement")}
                label={isRun ? t("paceTrend") : t("hrTrend")}
                height={110}
              />
            </GlassCard>
          </div>
        ) : (
          <GlassCard title={t("detail")}>
            <p className="text-sm text-foreground/55">{t("noActivities")}</p>
          </GlassCard>
        )}
      </div>
    </>
  );
}

export async function RecoveryView({ data, today, locale }: SportViewProps) {
  const t = await getTranslations("sport");
  const source = await sourceLine(data, locale);
  const last7 = lastNDays(data.health, today, 7);
  const last28 = lastNDays(data.health, today, 28);
  const latest = latestHealth(data.health);
  const series28 = calendarDays(data.health, today, 28);
  const batteryEdges = bodyBatteryEdges(data.health, today);
  const bbLatestDate =
    [...data.health].reverse().find((h) => batteryEdges.get(h.localDate)?.start != null || batteryEdges.get(h.localDate)?.end != null)?.localDate ?? null;
  const bbLatest = bbLatestDate ? batteryEdges.get(bbLatestDate)! : null;
  const bbLatestDay = bbLatestDate ? data.health.find((h) => h.localDate === bbLatestDate) ?? null : null;
  const dates28 = series28.map((d) => formatDate(d.date, locale, "long"));
  const sleepLegend = SLEEP_PHASES.map((p) => ({ label: t(`phase.${p.key}`), color: p.color }));
  const sleepBars28 = series28.map((d) => ({
    ...sleepBar(d.day, d.date, today, locale, t),
    label: formatDate(d.date, locale, "short"),
  }));
  const rows = [
    {
      key: "sleep",
      title: t("sleep"),
      unit: "h",
      values: series28.map((d) => (d.day?.sleepSec != null ? d.day.sleepSec / 3600 : null)),
      v7: averageOf(last7.map((h) => (h.sleepSec != null ? h.sleepSec / 3600 : null))),
      v28: averageOf(last28.map((h) => (h.sleepSec != null ? h.sleepSec / 3600 : null))),
      digits: 1,
      color: "#ffffff",
    },
    {
      key: "hrv",
      title: t("hrv"),
      unit: "ms",
      values: series28.map((d) => d.day?.hrvMs ?? null),
      v7: averageOf(last7.map((h) => h.hrvMs)),
      v28: averageOf(last28.map((h) => h.hrvMs)),
      digits: 0,
      color: "#7dd3fc",
    },
    {
      key: "rhr",
      title: t("restingHr"),
      unit: "bpm",
      values: series28.map((d) => d.day?.restingHr ?? null),
      v7: averageOf(last7.map((h) => h.restingHr)),
      v28: averageOf(last28.map((h) => h.restingHr)),
      digits: 0,
      color: "#ff7a45",
    },
    {
      key: "stress",
      title: t("stress"),
      unit: "",
      values: series28.map((d) => d.day?.avgStress ?? null),
      v7: averageOf(last7.map((h) => h.avgStress)),
      v28: averageOf(last28.map((h) => h.avgStress)),
      digits: 0,
      color: "#fbbf24",
    },
  ];

  return (
    <>
      <PageHero
        eyebrow={t("recoveryEyebrow")}
        headline={
          latest?.sleepSec != null
            ? t("recoveryHeadline", { duration: formatDuration(latest.sleepSec) })
            : t("recoveryHeadlineNoData")
        }
        accent={latest?.sleepSec != null ? t("recoveryHeadlineAccent") : undefined}
        sub={`${source} · ${t("stressDisclaimer")}`}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map((row) => (
          <GlassCard key={row.key} title={row.title} badge={t("last28")} footer={source}>
            <div className="flex items-end justify-between gap-4">
              <BigNumber
                value={row.v7.value != null ? row.v7.value.toFixed(row.digits) : EMPTY}
                unit={row.unit}
                sub={t("avg7", { n: row.v7.n })}
              />
              <p className="pb-1 text-right text-xs text-foreground/55">
                {t("avg28")}
                <span className="block text-lg tabular-nums text-foreground/85">
                  {row.v28.value != null ? row.v28.value.toFixed(row.digits) : EMPTY}
                </span>
                N={row.v28.n}
              </p>
            </div>
            <div className="mt-3">
              {row.key === "sleep" ? (
                <BarColumns items={sleepBars28} unit="h" kind="hours" height={110} labelEvery={7} legend={sleepLegend} missingLabel={t("noMeasurement")} />
              ) : (
                <Sparkline
                  values={row.values}
                  labels={dates28}
                  unit={row.unit}
                  digits={row.digits}
                  missingLabel={t("noMeasurement")}
                  color={row.color}
                  baseline={row.v28.value}
                  label={row.title}
                />
              )}
            </div>
          </GlassCard>
        ))}
        <GlassCard
          title={t("bodyBatteryDay")}
          badge={t("last28")}
          className="md:col-span-2"
          footer={`${source} · ${t("bodyBatteryNote")}`}
        >
          <div className="mb-4 flex flex-wrap items-end gap-x-10 gap-y-3">
            <BigNumber
              value={bbLatest?.start ? String(bbLatest.start.value) : EMPTY}
              sub={`${t("bbStart")}${bbLatest?.start ? ` · ${localTime(bbLatest.start.at, locale)}` : ""}`}
            />
            <BigNumber
              value={bbLatest?.end ? String(bbLatest.end.value) : EMPTY}
              sub={`${bbLatest?.endOngoing ? t("bbEndOngoing") : t("bbEnd")}${bbLatest?.end ? ` · ${localTime(bbLatest.end.at, locale)}` : ""}`}
            />
            <p className="pb-1 text-xs text-foreground/50">
              {bbLatestDate ? formatDate(bbLatestDate, locale, "long") : EMPTY}
              {bbLatestDay?.bodyBatteryCharged != null && bbLatestDay.bodyBatteryDrained != null
                ? ` · ${t("bbChargedDrained", { charged: bbLatestDay.bodyBatteryCharged, drained: bbLatestDay.bodyBatteryDrained })}`
                : ""}
            </p>
          </div>
          {series28.every((d) => batteryEdges.get(d.date)?.start == null && batteryEdges.get(d.date)?.end == null) ? (
            <p role="status" className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-6 text-sm text-foreground/65">
              {data.health.some((d) => d.bodyBatterySamples?.length) ? t("bbNoMatch") : t("bbNoSamples")}
            </p>
          ) : (
          <BodyBatteryDays
            items={series28.map((d) => {
              const edges = batteryEdges.get(d.date);
              return {
                label: formatDate(d.date, locale),
                title: formatDate(d.date, locale, "long"),
                start: edges?.start?.value ?? null,
                end: edges?.end?.value ?? null,
                details: [
                  edges?.start && edges.end
                    ? t("bbTimes", {
                        start: localTime(edges.start.at, locale) ?? EMPTY,
                        end: localTime(edges.end.at, locale) ?? EMPTY,
                      })
                    : null,
                  edges?.endOngoing ? t("bbOngoingNote") : null,
                  d.day?.bodyBatteryCharged != null && d.day?.bodyBatteryDrained != null
                    ? t("bbChargedDrained", { charged: d.day.bodyBatteryCharged, drained: d.day.bodyBatteryDrained })
                    : null,
                ].filter((line): line is string => line != null),
              };
            })}
            startLabel={t("bbStart")}
            endLabel={t("bbEnd")}
            missingLabel={t("noMeasurement")}
            height={140}
          />
          )}
        </GlassCard>
      </div>
    </>
  );
}

export async function AnalyticsView({ data, today, locale, href, selectedKind, selectedPeriod }: SportViewProps) {
  const t = await getTranslations("sport");
  const source = await sourceLine(data, locale);
  const thisYear = Number(today.slice(0, 4));
  const years = [...new Set([thisYear, ...data.activities.map((a) => Number(a.localDate.slice(0, 4)))])]
    .filter((y) => Number.isInteger(y) && y <= thisYear)
    .sort((a, b) => b - a);
  const requested = Number(selectedPeriod);
  const year = selectedPeriod !== "last12" && years.includes(requested) ? requested : null;
  const period = year != null ? yearPeriod(year) : last12Period(today);
  const periodKey = year != null ? String(year) : "last12";
  const periodName = year != null ? String(year) : t("periodLast12");
  const yearStart = period.from;
  const yearEnd = period.toExclusive;
  const total = summarizeRange(data.activities, yearStart, yearEnd);
  const days = minutesPerDay(data.activities, period);
  const months = hoursByMonth(data.activities, period);
  const peak = Math.max(...months);
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonthStart = addDays(monthStart, 32).slice(0, 7) + "-01";
  const prevMonthStart = addDays(monthStart, -1).slice(0, 7) + "-01";
  const kinds = compareByKind(data.activities, [
    { from: monthStart, toExclusive: nextMonthStart },
    { from: prevMonthStart, toExclusive: monthStart },
  ]);
  const yearKinds = compareByKind(data.activities, [{ from: yearStart, toExclusive: yearEnd }]);
  const activeKind =
    selectedKind && yearKinds.some((k) => k.key === selectedKind) ? selectedKind : (yearKinds[0]?.key ?? null);
  const stats = activeKind ? kindStats(data.activities, activeKind, period, today) : null;
  const monthTotals = [0, 1].map((i) => kinds.reduce((sum, k) => sum + k.elapsedSec[i]!, 0));
  const monthName = (start: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long" }).format(new Date(`${start}T00:00:00Z`));
  const thisMonthName = monthName(monthStart);
  const lastMonthName = monthName(prevMonthStart);
  const streak = longestStreak(data.activities.filter((a) => inPeriod(a.localDate, period)));
  const weeks = new Map<string, number>();
  for (const a of data.activities) {
    if (!inPeriod(a.localDate, period) || a.elapsedSec == null) continue;
    const key = weekStartOf(a.localDate);
    weeks.set(key, (weeks.get(key) ?? 0) + a.elapsedSec);
  }
  const biggest = [...weeks.entries()].sort((a, b) => b[1] - a[1])[0];
  const runs = data.activities.filter(
    (a) => inPeriod(a.localDate, period) && (a.sport === "running" || a.sport === "trail_running"),
  );
  const runPace = weightedPaceSecPerKm(runs);
  const kindMonths = hoursByMonthAndKind(data.activities, period);
  const rankedKinds = [...kindMonths.entries()].sort(
    (a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0),
  );
  const TOP_KINDS = 6;
  const kindColors = ["#ff7a45", "#38bdf8", "#a78bfa", "#34d399", "#fbbf24", "#f472b6"];
  const topKinds = rankedKinds.slice(0, TOP_KINDS).map(([key], i) => ({ key, label: kindLabel(t, key), color: kindColors[i]! }));
  const hasRest = rankedKinds.length > TOP_KINDS;
  const restColor = "#94a3b8";
  const kindLegend = [
    ...topKinds.map((k) => ({ label: k.label, color: k.color })),
    ...(hasRest ? [{ label: t("otherSports"), color: restColor }] : []),
  ];
  const monthSegments = Array.from({ length: 12 }, (_, m) => {
    const parts = topKinds.map((k) => ({ key: k.key, label: k.label, color: k.color, value: kindMonths.get(k.key)![m]! }));
    if (hasRest) {
      const rest = rankedKinds.slice(TOP_KINDS).reduce((sum, [, hours]) => sum + hours[m]!, 0);
      parts.push({ key: "rest", label: t("otherSports"), color: restColor, value: rest });
    }
    return parts.filter((p) => p.value > 0);
  });
  const bucketDates = periodMonths(period).map((m) => new Date(`${m}-01T00:00:00Z`));
  const monthNamesLong = bucketDates.map((d) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" }).format(d));
  const monthLabels = bucketDates.map((d) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short" }).format(d));

  return (
    <>
      <PageHero
        eyebrow={t("analyticsEyebrow", { year: periodName })}
        headline={t("analyticsHeadline", { count: total.count })}
        accent={t("analyticsHeadlineAccent", { days: days.size })}
        sub={`${t("analyticsSub", {
          hours: formatHours(total.elapsedSec / 3600),
          km: formatKm(total.distanceM, 0),
        })} · ${source}`}
      />
      <nav aria-label={t("periodLabel")} className="mb-4 flex max-w-full flex-wrap items-center gap-2">
        <span className="text-[11px] uppercase tracking-[0.14em] text-foreground/55">{t("periodLabel")}</span>
        {["last12", ...years.map(String)].map((key) => (
          <a
            key={key}
            href={href({ view: "analytics", period: key })}
            aria-current={key === periodKey ? "true" : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs ${key === periodKey ? "border-white bg-white text-slate-900" : "border-white/15 text-foreground/75 hover:bg-white/10"}`}
          >
            {key === "last12" ? t("periodLast12") : key}
          </a>
        ))}
      </nav>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard title={t("everyDay")} badge={t("minutesPerDay")} className="lg:col-span-3" footer={data.coverageFrom ? t("coverageFrom", { date: formatDate(data.coverageFrom, locale, "long") }) : t("coverageUnknown")}>
          <YearHeatmap minutesByDate={days} from={period.from} toExclusive={period.toExclusive} label={t("everyDay")} noActivityLabel={t("noActivitiesDay")} />
        </GlassCard>
        <GlassCard title={t("hoursByMonth")} badge={t("peak", { month: monthLabels[months.indexOf(peak)] ?? EMPTY, hours: Math.round(peak) })} className="lg:col-span-2">
          <BarColumns
            items={months.map((value, i) => ({
              label: monthLabels[i]!,
              title: monthNamesLong[i],
              value: value || null,
              segments: value > 0 ? monthSegments[i] : undefined,
            }))}
            unit="h"
            kind="hours"
            height={170}
            legend={kindLegend}
          />
        </GlassCard>
        <GlassCard title={t("bySportMonthly")} badge={t("hoursUnit")} className="lg:col-span-1" footer={source}>
          <CompareBars
            currentLabel={thisMonthName}
            previousLabel={lastMonthName}
            rows={kinds
              .filter((k) => k.elapsedSec[0]! > 0 || k.elapsedSec[1]! > 0)
              .map((k) => ({
                label: kindLabel(t, k.key),
                current: k.elapsedSec[0]!,
                previous: k.elapsedSec[1]!,
                currentText: `${formatHours(k.elapsedSec[0]! / 3600)} h`,
                previousText: `${formatHours(k.elapsedSec[1]! / 3600)} h`,
              }))}
          />
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
            {[
              [thisMonthName, monthTotals[0]!],
              [lastMonthName, monthTotals[1]!],
              [t("totalYear", { year: periodName }), total.elapsedSec],
            ].map(([label, sec]) => (
              <div key={String(label)}>
                <dt className="truncate text-[10px] uppercase tracking-wider text-foreground/45">{label}</dt>
                <dd className="text-lg font-light tabular-nums">{formatHours(Number(sec) / 3600)} h</dd>
              </div>
            ))}
          </dl>
        </GlassCard>
        <GlassCard title={t("sportStats")} badge={periodName} className="lg:col-span-3" footer={source}>
          <div id="sport-stats" className="-mt-1 scroll-mt-24">
            <p className="mb-3 text-xs text-foreground/55">{t("sportStatsSub", { year: periodName })}</p>
            <ul className="mb-5 flex flex-wrap gap-2">
              {yearKinds.map((k) => (
                <li key={k.key}>
                  <a
                    href={`${href({ view: "analytics", kind: k.key, period: periodKey })}#sport-stats`}
                    aria-current={k.key === activeKind ? "true" : undefined}
                    className={`inline-block rounded-full border px-3 py-1.5 text-xs ${
                      k.key === activeKind
                        ? "border-white bg-white text-slate-900"
                        : "border-white/15 text-foreground/75 hover:bg-white/10"
                    }`}
                  >
                    {kindLabel(t, k.key)}
                  </a>
                </li>
              ))}
            </ul>
            {stats && stats.count > 0 ? (
              <>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                  {[
                    [t("statCount"), String(stats.count)],
                    [t("statTime"), `${formatHours(stats.elapsedSec / 3600)} h`],
                    [t("statDistance"), stats.distanceM != null ? `${formatKm(stats.distanceM, 0)} km` : EMPTY],
                    [t("statAvgSession"), formatDuration(stats.avgElapsedSec)],
                    [t("statLongest"), stats.longest ? formatDuration(stats.longest.sec) : EMPTY],
                    [t("statElevation"), stats.elevationM != null ? `${Math.round(stats.elevationM)} m` : EMPTY],
                    [`${t("statAvgHr")}${stats.avgHr.n ? ` (N=${stats.avgHr.n})` : ""}`, stats.avgHr.value != null ? `${Math.round(stats.avgHr.value)} bpm` : EMPTY],
                    [t("statLoad"), stats.trainingLoad != null ? String(Math.round(stats.trainingLoad)) : EMPTY],
                    ...(stats.paceSecPerKm != null ? [[t("statPace"), `${formatPace(stats.paceSecPerKm)} /km`]] : []),
                    ...(stats.speedKmh != null ? [[t("statSpeed"), `${stats.speedKmh.toFixed(1)} km/h`]] : []),
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{label}</dt>
                      <dd className="mt-0.5 text-2xl font-light tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                {stats.distanceM != null && stats.distanceKnown < stats.count ? (
                  <p className="mt-3 text-xs text-warning">
                    {t("partialDistance", { known: stats.distanceKnown, total: stats.count })}
                  </p>
                ) : null}
                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
                  <div className="lg:col-span-2">
                    <p className="mb-2 text-[11px] uppercase tracking-wider text-foreground/45">{t("statMonths")}</p>
                    <BarColumns
                      items={stats.hoursByMonth.map((value, i) => ({ label: monthLabels[i]!, value: value || null }))}
                      unit="h"
                      kind="hours"
                      height={120}
                    />
                  </div>
                  <div>
                    <p className="mb-2 text-[11px] uppercase tracking-wider text-foreground/45">{t("statWeekdays")}</p>
                    <BarColumns
                      items={stats.weekdayCounts.map((value, i) => ({
                        label: formatWeekday(addDays(weekStartOf(today), i), locale),
                        value: value || null,
                      }))}
                      unit={t("activitiesUnit")}
                      digits={0}
                      height={120}
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <p className="mb-2 text-[11px] uppercase tracking-wider text-foreground/45">{t("statWeeks")}</p>
                    <BarColumns
                      items={stats.weeks.map((w) => ({
                        label: formatDate(w.start, locale, "short"),
                        title: formatDate(w.start, locale, "long"),
                        value: w.hours || null,
                      }))}
                      unit="h"
                      kind="hours"
                      height={100}
                    />
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-foreground/55">{t("noSportData")}</p>
            )}
          </div>
        </GlassCard>
        <GlassCard title={t("highlights")} className="lg:col-span-3">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              [t("longestStreak"), streak.days ? t("daysCount", { count: streak.days }) : EMPTY],
              [t("biggestWeek"), biggest ? `${formatHours(biggest[1] / 3600)} h` : EMPTY],
              [t("runPaceWeighted"), runPace != null ? `${formatPace(runPace)} /km` : EMPTY],
              [t("totalDistance"), total.distanceCoverage.known ? `${formatKm(total.distanceM, 0)} km` : EMPTY],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{label}</dt>
                <dd className="mt-0.5 text-2xl font-light tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </GlassCard>
      </div>
    </>
  );
}

export async function RacesView({ data, today, locale, editable }: SportViewProps) {
  const t = await getTranslations("sport");
  const upcoming = data.races
    .filter((r) => r.raceDate >= today)
    .sort((a, b) => a.raceDate.localeCompare(b.raceDate));
  const past = data.races
    .filter((r) => r.raceDate < today)
    .sort((a, b) => b.raceDate.localeCompare(a.raceDate));
  const next = upcoming[0];
  const nextDays = next ? daysUntil(next.raceDate, today) : null;

  return (
    <>
      <PageHero
        eyebrow={t("racesEyebrow")}
        headline={
          next && nextDays != null
            ? nextDays === 0
              ? t("racesHeadlineToday")
              : t("racesHeadline", { days: nextDays })
            : t("racesHeadlineNone")
        }
        accent={next?.title}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { title: t("upcoming"), races: upcoming },
          { title: t("past"), races: past },
        ].map((group) => (
          <GlassCard key={group.title} title={group.title}>
            {group.races.length === 0 ? (
              <p className="text-sm text-foreground/55">
                {group.races === past ? t("noPastRace") : t("noRace")}
              </p>
            ) : (
              <ul className="divide-y divide-white/5">
                {group.races.map((race) => {
                  const days = daysUntil(race.raceDate, today);
                  return (
                    <li key={race.id} className="flex items-start justify-between gap-4 py-3">
                      <span>
                        <span className="block text-sm font-medium">{race.title}</span>
                        <span className="block text-xs text-foreground/50">
                          {formatDate(race.raceDate, locale, "long")}
                          {race.location ? ` · ${race.location}` : ""}
                          {` · ${t(`sports.${race.sport}`)}`}
                          {race.distanceM ? ` · ${formatKm(race.distanceM, 1)} km` : ""}
                        </span>
                        {race.legs?.length ? (
                          <span className="mt-1 block space-y-0.5 text-xs text-foreground/60">
                            {race.legs.map((leg) => (
                              <span key={leg.sport} className="block">
                                {t(`sports.${leg.sport}`)}
                                {leg.distanceM ? ` · ${formatKm(leg.distanceM, leg.distanceM < 10_000 ? 2 : 1)} km` : ""}
                                {leg.targetTimeSec != null ? ` · ${t("target")} ${formatTarget(leg.targetTimeSec)}` : ""}
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 items-start gap-2 whitespace-nowrap text-right text-xs text-foreground/60">
                        <span>
                        {days != null ? (
                          <span className="block text-lg font-light tabular-nums text-foreground">
                            {days === 0 ? t("raceToday") : t("inDays", { days })}
                          </span>
                        ) : null}
                        {(() => {
                          const target = raceTarget(race);
                          if (!target) return t("noTarget");
                          return (
                            <>
                              {`${t("target")} ${formatTarget(target.sec)}`}
                              {target.derived ? <span className="block text-[10px] text-foreground/40">{t("targetFromLegs")}</span> : null}
                            </>
                          );
                        })()}
                        </span>
                        {editable ? <span className="flex"><EditRaceButton race={race} /><DeleteRaceButton id={race.id} /></span> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>
        ))}
        {editable ? (
          <GlassCard title={t("raceAddTitle")} className="md:col-span-2">
            <RaceForm />
          </GlassCard>
        ) : null}
      </div>
    </>
  );
}
