"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { snoozeTarget } from "../reminders";
import { SNOOZE_OPTIONS, type Reminder } from "../types";
import { patchReminder, useReminderTime } from "./RemindersBoard";

const POLL_MS = 60_000;
const PILL = "rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10";

/**
 * Banner of reminders that are due now. Polls while the app is open and refreshes
 * when the tab regains focus (the "due list on return"). Silent when signed out or in demo.
 */
export function DueReminders() {
  const t = useTranslations("planner.reminders");
  const router = useRouter();
  const timeLabel = useReminderTime();
  const demo = useSearchParams().get("demo") === "1";
  const [due, setDue] = useState<Reminder[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/planner/reminders?due=1", { cache: "no-store" });
      if (!response.ok) return setDue([]);
      const body = (await response.json()) as { data?: Reminder[] };
      setDue(Array.isArray(body.data) ? body.data : []);
    } catch {
      // Offline or transient failure: keep what we had; the next poll retries.
    }
  }, []);

  useEffect(() => {
    if (demo) return;
    // Deferred so the first poll does not set state synchronously inside the effect.
    const first = setTimeout(() => void load(), 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load(); // no polling from background tabs
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [demo, load]);

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(true);
    const ok = await patchReminder(id, body);
    setBusy(false);
    if (ok) {
      await load();
      router.refresh();
    }
  }

  if (demo || due.length === 0) return null;
  return (
    <section role="alert" aria-label={t("dueLabel")} className="mb-5 rounded-2xl border border-warning/50 bg-warning/10 px-4 py-3 text-sm text-warning">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em]">🔔 {t("dueTitle", { count: due.length })}</h2>
      <ul className="mt-2 flex flex-col gap-2">
        {due.slice(0, 5).map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {r.title} <span className="text-xs opacity-70">· {timeLabel(r.remindAt)}</span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={() => act(r.id, { status: "done" })} className={PILL}>{t("done")}</button>
              {SNOOZE_OPTIONS.map((option) => (
                <button key={option} type="button" disabled={busy} onClick={() => act(r.id, { remindAt: snoozeTarget(option, new Date()) })} className={PILL}>
                  {t(`snooze.${option}`)}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {due.length > 5 ? <p className="mt-2 text-xs opacity-70">{t("more", { count: due.length - 5 })}</p> : null}
    </section>
  );
}
