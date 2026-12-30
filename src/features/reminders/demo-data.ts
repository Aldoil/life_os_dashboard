import type { Reminder } from "./types";

/** Synthetic demo reminders relative to `now` (never persisted). */
export function buildDemoReminders(now: Date): Reminder[] {
  const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();
  return [
    { id: "demo-rem-due", title: "Demo: zadzwonić do lekarza", remindAt: at(-30), status: "pending" },
    { id: "demo-rem-later", title: "Demo: odebrać paczkę", remindAt: at(180), status: "pending" },
    { id: "demo-rem-done", title: "Demo: zapłacić rachunek", remindAt: at(-1500), status: "done" },
  ];
}
