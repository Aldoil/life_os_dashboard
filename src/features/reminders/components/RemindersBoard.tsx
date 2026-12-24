"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { isoToZonedLocal, zonedLocalToIso } from "@/lib/dates";
import { formatDate } from "@/features/sport/format";
import { partitionReminders, snoozeTarget } from "../reminders";
import { SNOOZE_OPTIONS, type Reminder, type SnoozeOption } from "../types";

const INPUT = "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm outline-none focus:border-accent";
const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";

export async function patchReminder(id: string, body: Record<string, unknown>): Promise<boolean> {
  const response = await fetch(`/api/v1/planner/reminders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.ok;
}

export function useReminderTime() {
  const locale = useLocale();
  return (iso: string): string => {
    const local = isoToZonedLocal(iso);
    return `${formatDate(local.slice(0, 10), locale, "long")}, ${local.slice(11)}`;
  };
}

export function RemindersBoard({
  reminders,
  nowIso,
  editable,
  sourceLabel,
}: {
  reminders: Reminder[];
  /** Server render time, so the first client render matches the server HTML. */
  nowIso: string;
  editable: boolean;
  sourceLabel: string;
}) {
  const t = useTranslations("planner.reminders");
  const router = useRouter();
  const timeLabel = useReminderTime();
  const [now, setNow] = useState(() => new Date(nowIso));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const { due, upcoming, finished } = useMemo(() => partitionReminders(reminders, now), [reminders, now]);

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

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const iso = zonedLocalToIso(String(form.get("remindAt") ?? ""));
    if (!title) return setMessage(t("needTitle"));
    if (!iso) return setMessage(t("needTime"));
    const target = event.currentTarget;
    if (await run(() => fetch("/api/v1/planner/reminders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, remindAt: iso }) }))) {
      target.reset();
      setShowForm(false);
    }
  }

  const actions = (r: Reminder, pending: boolean) =>
    editable ? (
      <div className="flex shrink-0 flex-wrap items-start justify-end gap-1.5">
        {pending ? (
          <>
            <button type="button" disabled={busy} onClick={() => run(() => patchReminder(r.id, { status: "done" }))} className={PILL}>{t("done")}</button>
            {SNOOZE_OPTIONS.map((option: SnoozeOption) => (
              <button key={option} type="button" disabled={busy} onClick={() => run(() => patchReminder(r.id, { remindAt: snoozeTarget(option, new Date()) }))} className={PILL}>
                {t(`snooze.${option}`)}
              </button>
            ))}
            <button type="button" disabled={busy} onClick={() => run(() => patchReminder(r.id, { status: "dismissed" }))} className={PILL}>{t("dismiss")}</button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => run(() => patchReminder(r.id, { status: "pending" }))} className={PILL}>{t("reopen")}</button>
        )}
        {confirmId === r.id ? (
          <>
            <button type="button" disabled={busy} onClick={async () => { if (await run(() => fetch(`/api/v1/planner/reminders/${r.id}`, { method: "DELETE" }))) setConfirmId(null); }} className={`${PILL} border-warning/50 text-warning`}>{t("confirmDelete")}</button>
            <button type="button" onClick={() => setConfirmId(null)} className={PILL}>{t("cancel")}</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmId(r.id)} className={PILL}>{t("delete")}</button>
        )}
      </div>
    ) : null;

  const list = (items: Reminder[], pending: boolean, tone: string) => (
    <ul className="flex flex-col gap-2">
      {items.map((r) => (
        <li key={r.id} className={`flex flex-wrap items-start justify-between gap-3 rounded-3xl border bg-white/[0.05] p-4 backdrop-blur-md ${tone}`}>
          <div className="min-w-0">
            <p className={`text-sm font-medium ${pending ? "" : "line-through opacity-60"}`}>🔔 {r.title}</p>
            <p className="mt-1 text-xs text-foreground/60">{timeLabel(r.remindAt)}{!pending ? ` · ${t(`status.${r.status}`)}` : ""}</p>
          </div>
          {actions(r, pending)}
        </li>
      ))}
    </ul>
  );

  const section = (title: string, items: Reminder[], pending: boolean, tone = "border-white/10") =>
    items.length > 0 ? (
      <section className="flex flex-col gap-2" aria-label={title}>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{title} <span className="tabular-nums">{items.length}</span></h2>
        {list(items, pending, tone)}
      </section>
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      {editable ? (
        <div className="flex justify-end">
          <button type="button" onClick={() => setShowForm((open) => !open)} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">
            {showForm ? t("cancel") : `+ ${t("addReminder")}`}
          </button>
        </div>
      ) : null}
      {showForm && editable ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
          <form onSubmit={create} className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label={t("addReminder")}>
            <label className="text-xs text-foreground/60">
              {t("fieldTitle")}
              <input name="title" maxLength={160} className={`${INPUT} mt-1`} />
            </label>
            <label className="text-xs text-foreground/60">
              {t("fieldWhen")}
              <input name="remindAt" type="datetime-local" defaultValue={isoToZonedLocal(new Date(Date.now() + 3_600_000).toISOString())} className={`${INPUT} mt-1`} />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" disabled={busy} className="rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white disabled:opacity-50">{t("add")}</button>
              <button type="button" onClick={() => setShowForm(false)} className={`${PILL} px-5 py-2 text-sm`}>{t("cancel")}</button>
            </div>
          </form>
        </section>
      ) : null}
      {message ? <p role="alert" className="text-sm text-warning">{message}</p> : null}
      {reminders.length === 0 ? (
        <p className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/60">{t("empty")}</p>
      ) : null}
      {section(t("sectionDue"), due, true, "border-warning/50")}
      {section(t("sectionUpcoming"), upcoming, true)}
      {section(t("sectionFinished"), finished, false)}
      <p className="text-[11px] text-foreground/45">{t("source")}: {sourceLabel} · {t("footer")}</p>
    </div>
  );
}
