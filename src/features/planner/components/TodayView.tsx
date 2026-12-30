"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { GlassCard } from "@/components/ui/glass";
import { formatDate } from "@/features/sport/format";
import type { CalendarEvent } from "../calendar";
import { GoalProgressBar, usePeriodLabel, useProgressText } from "@/features/goals/components/GoalsBoard";
import type { Goal, GoalProgress } from "@/features/goals/types";
import { putCheckin } from "@/features/habits/components/HabitsBoard";
import type { Habit } from "@/features/habits/types";
import { patchReminder, useReminderTime } from "@/features/reminders/components/RemindersBoard";
import type { Reminder } from "@/features/reminders/types";
import { agendaFor, daysUntil, dueTodayOrOverdue, topPriorities } from "../today";
import { isOverdue, todoLabel } from "../todos";
import type { TodoItem } from "../types";

export type TodaySportSummary = {
  nextRace: { title: string; date: string; href: string } | null;
  lastActivity: { title: string; date: string; href: string } | null;
};

export function TodayView({
  todos,
  events,
  sport,
  goals,
  goalProgress,
  goalsAvailable,
  goalsHref,
  habits,
  habitsAvailable,
  habitsHref,
  reminders,
  remindersAvailable,
  remindersHref,
  sportAvailable,
  today,
  editable,
  todoHref,
  calendarHref,
  sourceLabel,
}: {
  todos: TodoItem[];
  events: CalendarEvent[];
  sport: TodaySportSummary;
  /** Active goals whose period includes today. */
  goals: Goal[];
  goalProgress: Record<string, GoalProgress>;
  /** False when the goals read failed. */
  goalsAvailable: boolean;
  goalsHref: string;
  /** Habits that still need a check-in today. */
  habits: Habit[];
  habitsAvailable: boolean;
  habitsHref: string;
  /** Pending reminders for today (and overdue ones). */
  reminders: Reminder[];
  remindersAvailable: boolean;
  remindersHref: string;
  /** False when the sport read failed (shown instead of pretending there is nothing). */
  sportAvailable: boolean;
  today: string;
  editable: boolean;
  todoHref: string;
  calendarHref: string;
  sourceLabel: string;
}) {
  const t = useTranslations("planner.today");
  const tp = useTranslations("planner");
  const tg = useTranslations("planner.goals");
  const progressText = useProgressText();
  const periodLabel = usePeriodLabel();
  const th = useTranslations("planner.habits");
  const tr = useTranslations("planner.reminders");
  const reminderTime = useReminderTime();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const agenda = agendaFor(events, today);
  const allDay = agenda.filter((e) => !e.startTime);
  const timed = agenda.filter((e) => e.startTime);
  const tasks = dueTodayOrOverdue(todos, today);
  const top = topPriorities(todos, today);
  const footer = `${sourceLabel} · ${t("freshness")}`;

  async function setStatus(item: TodoItem, status: "todo" | "in_progress" | "done") {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/v1/planner/todos/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error("request failed");
      router.refresh();
    } catch {
      setMessage(tp("saveError"));
    } finally {
      setBusy(false);
    }
  }

  const entry = (e: CalendarEvent) => {
    const body = (
      <>
        <span className="w-24 shrink-0 tabular-nums text-foreground/60">
          {e.startTime ? `${e.startTime}–${e.endTime ?? ""}` : t("allDay")}
        </span>
        <span className={e.done ? "line-through opacity-60" : ""}>{e.title}</span>
      </>
    );
    return (
      <li key={e.id} className="text-sm">
        {e.href ? (
          <a href={e.href} className="flex gap-2 rounded-lg px-1 py-1 hover:bg-white/10">
            {body}
            <span className="ml-auto text-[11px] text-foreground/45">{t(`source.${e.source}`)}</span>
          </a>
        ) : (
          <div className="flex gap-2 px-1 py-1">
            {body}
            <span className="ml-auto text-[11px] text-foreground/45">{t(`source.${e.source}`)}</span>
          </div>
        )}
      </li>
    );
  };

  const taskRow = (item: TodoItem) => (
    <li key={item.id} className="flex items-start gap-3 py-1.5 text-sm">
      <button
        type="button"
        role="checkbox"
        aria-checked={false}
        aria-label={`${tp("markDone")}: ${todoLabel(item)}`}
        disabled={!editable || busy}
        onClick={() => setStatus(item, "done")}
        className="mt-0.5 flex h-5 w-5 shrink-0 rounded-full border border-white/35 hover:bg-white/15 disabled:cursor-not-allowed"
      />
      <div className="min-w-0 flex-1">
        <p>
          {todoLabel(item)}
          {item.status === "in_progress" ? (
            <span className="ml-2 rounded-full border border-accent/50 px-2 py-0.5 text-[10px] uppercase tracking-wider text-accent">
              {tp("statusInProgress")}
            </span>
          ) : null}
          {item.priority === "high" ? (
            <span className="ml-2 rounded-full border border-warning/60 px-2 py-0.5 text-[10px] uppercase tracking-wider text-warning">
              {tp("priority.high")}
            </span>
          ) : null}
        </p>
        <p className={`text-xs ${isOverdue(item, today) ? "text-warning" : "text-foreground/55"}`}>
          {item.dueDate ? formatDate(item.dueDate, locale, "long") : ""}
          {item.dueTime ? `, ${item.dueTime}` : ""}
          {isOverdue(item, today) ? ` · ${tp("overdue")}` : ""}
        </p>
      </div>
      {editable && item.status !== "done" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => setStatus(item, item.status === "in_progress" ? "todo" : "in_progress")}
          className="shrink-0 rounded-full border border-white/10 px-3 py-1 text-xs hover:bg-white/10"
        >
          {item.status === "in_progress" ? tp("stopProgress") : tp("startProgress")}
        </button>
      ) : null}
    </li>
  );

  const empty = (text: string) => <p className="text-sm text-foreground/55">{text}</p>;

  return (
    <div className="flex flex-col gap-4">
      {message ? (
        <p role="alert" className="text-sm text-warning">
          {message}
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard title={t("agenda")} badge={formatDate(today, locale, "long")} footer={`${footer} · ${t("agendaSources")}`}>
          {agenda.length === 0 ? (
            empty(t("agendaEmpty"))
          ) : (
            <>
              {allDay.length > 0 ? (
                <div className="mb-2">
                  <p className="mb-1 text-[11px] uppercase tracking-wider text-foreground/45">{t("allDay")}</p>
                  <ul>{allDay.map(entry)}</ul>
                </div>
              ) : null}
              {timed.length > 0 ? <ul>{timed.map(entry)}</ul> : null}
            </>
          )}
          <a href={calendarHref} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">
            {t("openCalendar")}
          </a>
        </GlassCard>

        <GlassCard title={t("top")} footer={`${footer} · ${t("topRule")}`}>
          {top.length === 0 ? empty(t("topEmpty")) : <ol className="list-decimal pl-5 marker:text-foreground/45">{top.map(taskRow)}</ol>}
        </GlassCard>

        <GlassCard title={t("tasks")} badge={String(tasks.length)} footer={`${footer} · ${t("tasksRule")}`}>
          {tasks.length === 0 ? empty(t("tasksEmpty")) : <ul>{tasks.map(taskRow)}</ul>}
          <a href={todoHref} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">
            {t("openTodo")}
          </a>
        </GlassCard>

        <GlassCard title={t("goals")} badge={goalsAvailable ? String(goals.length) : null} footer={`${footer} · ${t("goalsRule")}`}>
          {!goalsAvailable ? (
            empty(t("goalsUnavailable"))
          ) : goals.length === 0 ? (
            empty(t("goalsEmpty"))
          ) : (
            <ul className="flex flex-col gap-3">
              {goals.map((g) => {
                const p = goalProgress[g.id] ?? { actual: null, ratio: null, reason: null };
                return (
                  <li key={g.id} className="text-sm">
                    <p>
                      🎯 {g.title} <span className="text-[11px] text-foreground/50">· {tg(`period.${g.period}`)} {periodLabel(g)}</span>
                    </p>
                    {g.target != null ? (
                      <div className="mt-1 flex flex-col gap-1">
                        <GoalProgressBar ratio={p.ratio} />
                        <p className="text-xs tabular-nums text-foreground/65">{progressText(g, p)}</p>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          <a href={goalsHref} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">
            {t("openGoals")}
          </a>
        </GlassCard>

        <GlassCard title={t("habits")} badge={habitsAvailable ? String(habits.length) : null} footer={`${footer} · ${t("habitsRule")}`}>
          {!habitsAvailable ? (
            empty(t("habitsUnavailable"))
          ) : habits.length === 0 ? (
            empty(t("habitsDone"))
          ) : (
            <ul className="flex flex-col gap-1">
              {habits.map((h) => (
                <li key={h.id} className="flex items-center gap-3 py-1 text-sm">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={false}
                    aria-label={`${th("checkIn")}: ${h.title}`}
                    disabled={!editable || busy}
                    onClick={async () => {
                      setBusy(true);
                      setMessage(null);
                      const ok = await putCheckin(h.id, today, true).catch(() => false);
                      setBusy(false);
                      if (ok) router.refresh();
                      else setMessage(tp("saveError"));
                    }}
                    className="flex h-5 w-5 shrink-0 rounded-full border border-white/35 hover:bg-white/15 disabled:cursor-not-allowed"
                  />
                  <span>🔥 {h.title}</span>
                </li>
              ))}
            </ul>
          )}
          <a href={habitsHref} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">
            {t("openHabits")}
          </a>
        </GlassCard>

        <GlassCard title={t("reminders")} badge={remindersAvailable ? String(reminders.length) : null} footer={`${footer} · ${t("remindersRule")}`}>
          {!remindersAvailable ? (
            empty(t("remindersUnavailable"))
          ) : reminders.length === 0 ? (
            empty(t("remindersEmpty"))
          ) : (
            <ul className="flex flex-col gap-1">
              {reminders.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-1 text-sm">
                  <span>🔔 {r.title} <span className="text-xs text-foreground/55">· {reminderTime(r.remindAt)}</span></span>
                  {editable ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setMessage(null);
                        const ok = await patchReminder(r.id, { status: "done" }).catch(() => false);
                        setBusy(false);
                        if (ok) router.refresh();
                        else setMessage(tp("saveError"));
                      }}
                      className="shrink-0 rounded-full border border-white/10 px-3 py-1 text-xs hover:bg-white/10"
                    >
                      {tr("done")}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <a href={remindersHref} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">
            {t("openReminders")}
          </a>
        </GlassCard>

        <GlassCard title={t("sport")} footer={`${t("sportSource")} · ${t("sportNote")}`}>
          {!sportAvailable ? (
            empty(t("sportUnavailable"))
          ) : (
            <dl className="flex flex-col gap-3 text-sm">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{t("nextRace")}</dt>
                <dd className="mt-0.5">
                  {sport.nextRace ? (
                    <a href={sport.nextRace.href} className="hover:underline">
                      🏁 {sport.nextRace.title} · {formatDate(sport.nextRace.date, locale, "long")} ·{" "}
                      {t("inDays", { count: daysUntil(sport.nextRace.date, today) })}
                    </a>
                  ) : (
                    <span className="text-foreground/55">{t("noRace")}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{t("lastActivity")}</dt>
                <dd className="mt-0.5">
                  {sport.lastActivity ? (
                    <a href={sport.lastActivity.href} className="hover:underline">
                      {sport.lastActivity.title} · {formatDate(sport.lastActivity.date, locale, "long")}
                    </a>
                  ) : (
                    <span className="text-foreground/55">{t("noActivity")}</span>
                  )}
                </dd>
              </div>
            </dl>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
