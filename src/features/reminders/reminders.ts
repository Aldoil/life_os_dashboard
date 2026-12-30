import { addDays } from "@/features/sport/calculations";
import { isoToZonedLocal, zonedLocalToIso } from "@/lib/dates";
import type { Reminder, SnoozeOption } from "./types";

export function isDue(reminder: Pick<Reminder, "status" | "remindAt">, now: Date): boolean {
  return reminder.status === "pending" && Date.parse(reminder.remindAt) <= now.getTime();
}

/** Due (oldest first), upcoming pending (soonest first) and finished (newest first). */
export function partitionReminders(reminders: readonly Reminder[], now: Date) {
  const byTime = (a: Reminder, b: Reminder) => a.remindAt.localeCompare(b.remindAt);
  const due = reminders.filter((r) => isDue(r, now)).sort(byTime);
  const upcoming = reminders.filter((r) => r.status === "pending" && !isDue(r, now)).sort(byTime);
  const finished = reminders.filter((r) => r.status !== "pending").sort((a, b) => byTime(b, a));
  return { due, upcoming, finished };
}

/** New remind-at for a snooze: +10 min / +1 h from `now`, or 09:00 local time the next day. */
export function snoozeTarget(option: SnoozeOption, now: Date): string {
  if (option === "10m") return new Date(now.getTime() + 10 * 60_000).toISOString();
  if (option === "1h") return new Date(now.getTime() + 60 * 60_000).toISOString();
  const today = isoToZonedLocal(now.toISOString()).slice(0, 10);
  return zonedLocalToIso(`${addDays(today, 1)}T09:00`)!;
}

/** Pending reminders that belong to the local `today`, plus anything overdue from before. */
export function remindersForToday(reminders: readonly Reminder[], today: string): Reminder[] {
  return reminders
    .filter((r) => r.status === "pending" && isoToZonedLocal(r.remindAt).slice(0, 10) <= today)
    .sort((a, b) => a.remindAt.localeCompare(b.remindAt));
}
