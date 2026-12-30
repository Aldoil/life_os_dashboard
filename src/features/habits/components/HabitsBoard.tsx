"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatWeekday } from "@/features/sport/format";
import { weekStartOf } from "@/features/sport/calculations";
import { checkinMap, habitStreak, lastDays, weekCount, weeklyGoal } from "../habits";
import { HABIT_CADENCES, type Habit, type HabitCadence, type HabitCheckin } from "../types";

const INPUT = "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";

export async function putCheckin(habitId: string, date: string, done: boolean): Promise<boolean> {
  const response = await fetch(`/api/v1/planner/habits/${habitId}/checkins`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, done }),
  });
  return response.ok;
}

function HabitForm({
  initial,
  busy,
  onSubmit,
  onCancel,
}: {
  initial?: Habit;
  busy: boolean;
  onSubmit: (payload: { title: string; cadence: HabitCadence; weeklyTarget: number | null }) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("planner.habits");
  const [cadence, setCadence] = useState<HabitCadence>(initial?.cadence ?? "daily");
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return setError(t("needTitle"));
    const target = Number(form.get("weeklyTarget") ?? 0);
    if (cadence === "weekly" && !(Number.isInteger(target) && target >= 1 && target <= 7)) return setError(t("needTarget"));
    setError(null);
    onSubmit({ title, cadence, weeklyTarget: cadence === "weekly" ? target : null });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label={initial ? t("editHabit") : t("addHabit")}>
      <label className="text-xs text-foreground/60 sm:col-span-3">
        {t("fieldTitle")}
        <input name="title" maxLength={120} defaultValue={initial?.title ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldCadence")}
        <select value={cadence} onChange={(e) => setCadence(e.target.value as HabitCadence)} className={`${INPUT} mt-1`}>
          {HABIT_CADENCES.map((c) => (
            <option key={c} value={c} className="text-slate-900">{t(`cadence.${c}`)}</option>
          ))}
        </select>
      </label>
      {cadence === "weekly" ? (
        <label className="text-xs text-foreground/60">
          {t("fieldTarget")}
          <input name="weeklyTarget" type="number" min={1} max={7} defaultValue={initial?.weeklyTarget ?? 3} className={`${INPUT} mt-1`} />
        </label>
      ) : null}
      {error ? <p role="alert" className="text-xs text-warning sm:col-span-3">{error}</p> : null}
      <div className="flex gap-2 sm:col-span-3">
        <button type="submit" disabled={busy} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">
          {initial ? t("saveChanges") : t("add")}
        </button>
        <button type="button" onClick={onCancel} className={`${PILL} px-5 py-2 text-sm`}>{t("cancel")}</button>
      </div>
    </form>
  );
}

export function HabitsBoard({
  habits,
  checkins,
  today,
  editable,
  sourceLabel,
}: {
  habits: Habit[];
  checkins: HabitCheckin[];
  today: string;
  editable: boolean;
  sourceLabel: string;
}) {
  const t = useTranslations("planner.habits");
  const locale = useLocale();
  const router = useRouter();
  const [showArchived, setShowArchived] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const map = useMemo(() => checkinMap(checkins, today), [checkins, today]);
  const days = useMemo(() => lastDays(today, 7), [today]);
  const week = weekStartOf(today);
  const visible = habits.filter((h) => showArchived || !h.archived);

  async function run(action: () => Promise<Response | boolean>): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      const ok = typeof result === "boolean" ? result : result.ok;
      if (!ok) throw new Error("request failed");
      router.refresh();
      return true;
    } catch {
      setMessage(t("saveError"));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const json = (method: string, url: string, body?: unknown) =>
    fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs text-foreground/60">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          {t("showArchived")}
        </label>
        {editable ? (
          <button
            type="button"
            onClick={() => { setShowForm((open) => !open); setEditingId(null); }}
            className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white"
          >
            {showForm ? t("cancel") : `+ ${t("addHabit")}`}
          </button>
        ) : null}
      </div>

      {showForm && editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("addHabit")}</h2>
          <HabitForm
            busy={busy}
            onSubmit={async (payload) => {
              if (await run(() => json("POST", "/api/v1/planner/habits", payload))) setShowForm(false);
            }}
            onCancel={() => setShowForm(false)}
          />
        </section>
      ) : null}

      {message ? <p role="alert" className="text-sm text-warning">{message}</p> : null}

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((habit) => {
            const dates = map.get(habit.id) ?? new Set<string>();
            const streak = habitStreak(habit, dates, today);
            const count = weekCount(dates, week);
            const goal = weeklyGoal(habit);
            if (editingId === habit.id && editable) {
              return (
                <li key={habit.id} className="rounded-3xl border border-white/20 bg-white/[0.08] p-5 backdrop-blur-md">
                  <HabitForm
                    initial={habit}
                    busy={busy}
                    onSubmit={async (payload) => {
                      if (await run(() => json("PATCH", `/api/v1/planner/habits/${habit.id}`, payload))) setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              );
            }
            return (
              <li key={habit.id} className={`rounded-3xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-md ${habit.archived ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">🔥 {habit.title}</p>
                    <p className="mt-1 text-xs text-foreground/60">
                      {habit.cadence === "daily" ? t("cadence.daily") : t("weeklyLabel", { count: habit.weeklyTarget ?? 1 })}
                      {" · "}
                      {t("thisWeek", { count, goal })}
                      {" · "}
                      <span data-testid={`habit-streak-${habit.id}`}>{t(habit.cadence === "daily" ? "streakDays" : "streakWeeks", { count: streak })}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1" role="group" aria-label={t("lastDays")}>
                    {days.map((d) => {
                      const checked = dates.has(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`${habit.title}: ${d}`}
                          title={d}
                          disabled={!editable || busy || habit.archived}
                          onClick={() => run(() => putCheckin(habit.id, d, !checked))}
                          className={`flex h-9 w-9 flex-col items-center justify-center rounded-xl border text-[10px] leading-none transition-colors disabled:cursor-not-allowed ${
                            checked ? "border-white/80 bg-white/90 text-slate-900" : "border-white/15 hover:bg-white/10"
                          } ${d === today ? "ring-1 ring-accent" : ""}`}
                        >
                          <span className="capitalize">{formatWeekday(d, locale).slice(0, 2)}</span>
                          <span className="tabular-nums">{Number(d.slice(8))}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {editable ? (
                  <div className="mt-3 flex flex-wrap justify-end gap-1.5">
                    {confirmId === habit.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => { if (await run(() => json("DELETE", `/api/v1/planner/habits/${habit.id}`))) setConfirmId(null); }}
                          className={`${PILL} border-warning/50 text-warning`}
                        >
                          {t("confirmDelete")}
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className={PILL}>{t("cancel")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => { setEditingId(habit.id); setShowForm(false); }} className={PILL}>{t("edit")}</button>
                        <button type="button" disabled={busy} onClick={() => run(() => json("PATCH", `/api/v1/planner/habits/${habit.id}`, { archived: !habit.archived }))} className={PILL}>
                          {habit.archived ? t("restore") : t("archive")}
                        </button>
                        <button type="button" onClick={() => setConfirmId(habit.id)} className={PILL}>{t("delete")}</button>
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[11px] text-foreground/45">{t("source")}: {sourceLabel} · {t("footer")}</p>
    </div>
  );
}
