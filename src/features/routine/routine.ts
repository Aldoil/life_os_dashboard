import { addDays, weekStartOf } from "@/features/sport/calculations";
import { WEEKDAYS, type Routine, type RoutineCheckin } from "./types";

/** ISO weekday (1 = Mon .. 7 = Sun) of a local `YYYY-MM-DD` date, independent of the machine time zone. */
export function isoWeekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const js = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); // 0 = Sunday
  return js === 0 ? 7 : js;
}

export const normalizeWeekdays = (days: readonly number[]): number[] =>
  [...new Set(days)].filter((d) => (WEEKDAYS as readonly number[]).includes(d)).sort((a, b) => a - b);

export const isScheduled = (routine: Routine, date: string) => !routine.archived && routine.weekdays.includes(isoWeekday(date));

/** Routines that fall on `date`: timed ones by time, then untimed ones by title. */
export function routinesFor(routines: Routine[], date: string): Routine[] {
  return routines
    .filter((r) => isScheduled(r, date))
    .sort((a, b) => {
      if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title);
      if (a.startTime) return -1;
      if (b.startTime) return 1;
      return a.title.localeCompare(b.title);
    });
}

export const checkinKey = (routineId: string, date: string) => `${routineId}|${date}`;
export const checkinSet = (checkins: RoutineCheckin[]) => new Set(checkins.map((c) => checkinKey(c.routineId, c.localDate)));

/** The seven local dates of the Monday-first week containing `date`. */
export function weekDates(date: string): string[] {
  const start = weekStartOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Done / scheduled for `date` (null when nothing is scheduled; never a fake 0%). */
export function dayProgress(routines: Routine[], done: Set<string>, date: string): { done: number; total: number } | null {
  const list = routinesFor(routines, date);
  if (list.length === 0) return null;
  return { done: list.filter((r) => done.has(checkinKey(r.id, date))).length, total: list.length };
}

export type WeekdayPreset = "daily" | "workdays" | "weekend";
export const PRESETS: Record<WeekdayPreset, number[]> = {
  daily: [1, 2, 3, 4, 5, 6, 7],
  workdays: [1, 2, 3, 4, 5],
  weekend: [6, 7],
};
export const matchPreset = (days: number[]): WeekdayPreset | null => {
  const n = normalizeWeekdays(days).join();
  return (Object.keys(PRESETS) as WeekdayPreset[]).find((k) => PRESETS[k].join() === n) ?? null;
};
