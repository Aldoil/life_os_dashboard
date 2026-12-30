"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatWeekday } from "@/features/sport/format";
import { checkinKey, checkinSet, dayProgress, isScheduled, matchPreset, PRESETS, routinesFor, weekDates, type WeekdayPreset } from "../routine";
import { WEEKDAYS, type Routine, type RoutineCheckin } from "../types";

const INPUT = "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";
const REFERENCE_MONDAY = "2026-12-28";

export async function putRoutineCheckin(routineId: string, date: string, done: boolean): Promise<boolean> {
  const response = await fetch(`/api/v1/planner/routines/${routineId}/checkins`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, done }),
  });
  return response.ok;
}

function useWeekdayLabel() {
  const locale = useLocale();
  return (isoDay: number) => {
    const [y, m, d] = REFERENCE_MONDAY.split("-").map(Number);
    const date = new Date(Date.UTC(y!, m! - 1, d! + isoDay - 1)).toISOString().slice(0, 10);
    return formatWeekday(date, locale);
  };
}

type Payload = { title: string; weekdays: number[]; startTime: string | null; notes: string | null };

function RoutineForm({ initial, busy, onSubmit, onCancel }: { initial?: Routine; busy: boolean; onSubmit: (p: Payload) => void; onCancel: () => void }) {
  const t = useTranslations("planner.routine");
  const dayLabel = useWeekdayLabel();
  const [days, setDays] = useState<number[]>(initial?.weekdays ?? [...PRESETS.daily]);
  const [error, setError] = useState<string | null>(null);
  const preset = matchPreset(days);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return setError(t("needTitle"));
    if (days.length === 0) return setError(t("needDays"));
    setError(null);
    onSubmit({ title, weekdays: days, startTime: String(form.get("startTime") ?? "") || null, notes: String(form.get("notes") ?? "").trim() || null });
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label={initial ? t("editRoutine") : t("addRoutine")}>
      <label className="text-xs text-foreground/60 sm:col-span-2">
        {t("fieldTitle")}
        <input name="title" maxLength={120} defaultValue={initial?.title ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60">
        {t("fieldTime")}
        <input name="startTime" type="time" defaultValue={initial?.startTime ?? ""} className={`${INPUT} mt-1`} />
      </label>
      <label className="text-xs text-foreground/60 sm:col-span-3">
        {t("fieldNotes")}
        <textarea name="notes" rows={4} maxLength={4000} defaultValue={initial?.notes ?? ""} placeholder={t("notesPlaceholder")} className={`${INPUT} mt-1 resize-y`} />
      </label>
      <fieldset className="sm:col-span-3">
        <legend className="text-xs text-foreground/60">{t("fieldDays")}</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(Object.keys(PRESETS) as WeekdayPreset[]).map((p) => (
            <button key={p} type="button" aria-pressed={preset === p} onClick={() => setDays([...PRESETS[p]])}
              className={`${PILL} ${preset === p ? "bg-white/90 text-slate-900 hover:bg-white/90" : ""}`}>{t(`preset.${p}`)}</button>
          ))}
          <span aria-hidden="true" className="mx-1 w-px bg-white/15" />
          {WEEKDAYS.map((d) => {
            const on = days.includes(d);
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d].sort((a, b) => a - b))}
                className={`h-8 min-w-10 rounded-full border px-2 text-xs ${on ? "border-transparent bg-white/90 text-slate-900" : "border-white/15 text-foreground/70 hover:bg-white/10"}`}>
                {dayLabel(d)}
              </button>
            );
          })}
        </div>
      </fieldset>
      {error ? <p role="alert" className="text-xs text-warning sm:col-span-3">{error}</p> : null}
      <div className="flex gap-2 sm:col-span-3">
        <button type="submit" disabled={busy} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">{initial ? t("saveChanges") : t("add")}</button>
        <button type="button" onClick={onCancel} className={`${PILL} px-5 py-2 text-sm`}>{t("cancel")}</button>
      </div>
    </form>
  );
}

export function RoutineBoard({ routines, checkins, today, editable, sourceLabel }: { routines: Routine[]; checkins: RoutineCheckin[]; today: string; editable: boolean; sourceLabel: string }) {
  const t = useTranslations("planner.routine");
  const dayLabel = useWeekdayLabel();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const done = useMemo(() => checkinSet(checkins), [checkins]);
  const week = useMemo(() => weekDates(today), [today]);
  const active = routines.filter((r) => !r.archived);
  const archived = routines.filter((r) => r.archived);
  const todays = routinesFor(routines, today);
  const todayProgress = dayProgress(routines, done, today);

  async function run(action: () => Promise<Response | boolean>): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      if (!(typeof result === "boolean" ? result : result.ok)) throw new Error("request failed");
      router.refresh();
      return true;
    } catch {
      setMessage(t("saveError"));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const send = (method: string, url: string, body?: unknown) =>
    run(() => fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }));
  const toggle = (r: Routine, date: string) => run(() => putRoutineCheckin(r.id, date, !done.has(checkinKey(r.id, date))));
  const describe = (r: Routine) => {
    const p = matchPreset(r.weekdays);
    return `${p ? t(`preset.${p}`) : r.weekdays.map(dayLabel).join(", ")}${r.startTime ? ` · ${r.startTime}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
        <header className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("todayTitle")}</h2>
          <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-foreground/70">
            {todayProgress ? `${todayProgress.done}/${todayProgress.total}` : t("none")}
          </span>
        </header>
        {todays.length === 0 ? (
          <p className="mt-3 text-sm text-foreground/60">{active.length === 0 ? t("empty") : t("nothingToday")}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1">
            {todays.map((r) => {
              const isDone = done.has(checkinKey(r.id, today));
              return (
                <li key={r.id} className="flex items-center gap-3 py-1 text-sm">
                  <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${t("markDone")}: ${r.title}`} disabled={!editable || busy} onClick={() => toggle(r, today)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] disabled:cursor-not-allowed ${isDone ? "border-transparent bg-white/90 text-slate-900" : "border-white/35 hover:bg-white/15"}`}>
                    {isDone ? "✓" : ""}
                  </button>
                  <div className="min-w-0">
                    <span className={isDone ? "text-foreground/45 line-through" : ""}>{r.startTime ? <span className="mr-2 tabular-nums text-foreground/55">{r.startTime}</span> : null}{r.title}</span>
                    <Details notes={r.notes} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-foreground/45">{sourceLabel} · {t("freshness")}</p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{t("weekTitle")}</h2>
        {editable ? (
          <button type="button" onClick={() => { setShowForm((o) => !o); setEditingId(null); }} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">
            {showForm ? t("cancel") : `+ ${t("addRoutine")}`}
          </button>
        ) : null}
      </div>
      {showForm && editable ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-5">
          <RoutineForm busy={busy} onCancel={() => setShowForm(false)} onSubmit={async (p) => { if (await send("POST", "/api/v1/planner/routines", p)) setShowForm(false); }} />
        </div>
      ) : null}
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}

      {active.length === 0 ? null : (
        <div className="overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-md">
          <table className="w-full min-w-[34rem] border-separate border-spacing-y-1 text-sm">
            <thead>
              <tr className="text-xs text-foreground/55">
                <th scope="col" className="text-left font-normal">{t("routine")}</th>
                {week.map((d, i) => (
                  <th key={d} scope="col" className={`w-12 text-center font-normal ${d === today ? "text-foreground" : ""}`}>{dayLabel(i + 1)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {routinesAll(active).map((r) => (
                <tr key={r.id}>
                  <th scope="row" className="py-1 pr-3 text-left font-normal">
                    <span className="block">{r.title}</span>
                    <span className="block text-[11px] text-foreground/50">{describe(r)}</span>
                  </th>
                  {week.map((d) => {
                    const scheduled = isScheduled(r, d);
                    const isDone = done.has(checkinKey(r.id, d));
                    const future = d > today;
                    return (
                      <td key={d} className="text-center">
                        {scheduled ? (
                          <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${r.title} ${d}`} disabled={!editable || busy || future} onClick={() => toggle(r, d)}
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] disabled:cursor-not-allowed ${isDone ? "border-transparent bg-white/90 text-slate-900" : future ? "border-white/15" : "border-white/35 hover:bg-white/15"}`}>
                            {isDone ? "✓" : ""}
                          </button>
                        ) : <span aria-hidden="true" className="text-foreground/20">·</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {active.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {routinesAll(active).map((r) => (
            <li key={r.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              {editingId === r.id && editable ? (
                <RoutineForm initial={r} busy={busy} onCancel={() => setEditingId(null)} onSubmit={async (p) => { if (await send("PATCH", `/api/v1/planner/routines/${r.id}`, p)) setEditingId(null); }} />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-foreground/55">{describe(r)}</p>
                    {r.notes ? <p className="mt-1 whitespace-pre-line text-sm text-foreground/65">{r.notes}</p> : null}
                  </div>
                  {editable ? (
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => { setEditingId(r.id); setShowForm(false); }} className={PILL}>{t("edit")}</button>
                      <button type="button" disabled={busy} onClick={() => send("PATCH", `/api/v1/planner/routines/${r.id}`, { archived: true })} className={PILL}>{t("archive")}</button>
                      {confirmId === r.id ? (
                        <button type="button" disabled={busy} onClick={async () => { await send("DELETE", `/api/v1/planner/routines/${r.id}`); setConfirmId(null); }} className={`${PILL} text-danger`}>{t("confirmDelete")}</button>
                      ) : (
                        <button type="button" onClick={() => setConfirmId(r.id)} className={`${PILL} text-danger`}>{t("delete")}</button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {archived.length > 0 ? (
        <div>
          <button type="button" onClick={() => setShowArchived((o) => !o)} className={PILL}>{showArchived ? t("hideArchived") : t("showArchived", { count: archived.length })}</button>
          {showArchived ? (
            <ul className="mt-2 flex flex-col gap-2">
              {archived.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-sm text-foreground/60">
                  <span>{r.title} · {describe(r)}</span>
                  {editable ? <button type="button" disabled={busy} onClick={() => send("PATCH", `/api/v1/planner/routines/${r.id}`, { archived: false })} className={PILL}>{t("restore")}</button> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <p className="text-[11px] text-foreground/45">{t("rule")}</p>
    </div>
  );
}

/** Collapsible long description of a routine (steps, products, ...). */
export function Details({ notes }: { notes: string | null }) {
  const t = useTranslations("planner.routine");
  if (!notes) return null;
  return (
    <details className="mt-0.5 text-xs text-foreground/65">
      <summary className="cursor-pointer select-none text-foreground/55 hover:text-foreground">{t("showDetails")}</summary>
      <p className="mt-1 whitespace-pre-line">{notes}</p>
    </details>
  );
}

/** Timed routines first (by time), then untimed ones (by title), for a stable list. */
function routinesAll(list: Routine[]): Routine[] {
  return [...list].sort((a, b) => (a.startTime ?? "99:99").localeCompare(b.startTime ?? "99:99") || a.title.localeCompare(b.title));
}
