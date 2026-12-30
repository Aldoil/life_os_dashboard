import { addDays, weekStartOf } from "@/features/sport/calculations";
import { todoLabel } from "./todos";
import type { TodoItem } from "./types";

/** Default length of a timed to-do in the calendar grid (no duration is stored). */
export const DEFAULT_DURATION_MIN = 60;
export const DAY_END_MIN = 24 * 60;

export type CalendarSource = "todo" | "activity" | "race";
export const CALENDAR_SOURCES: readonly CalendarSource[] = ["todo", "activity", "race"];

/**
 * A calendar entry. `source` is the extension point for further read-only
 * sources (e.g. external calendars, planned workouts). Entries with an `href`
 * are read-only and link to their detail view.
 */
export type CalendarEvent = {
  id: string;
  title: string;
  /** Local date YYYY-MM-DD. */
  date: string;
  /** HH:MM or null for an all-day entry. */
  startTime: string | null;
  endTime: string | null;
  done: boolean;
  source: CalendarSource;
  /** Detail link for read-only entries; null for editable to-dos. */
  href: string | null;
};

export function timeToMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(minutes, DAY_END_MIN - 1));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

/** Snap for drag-and-drop in the time grid. */
export const DROP_SNAP_MIN = 15;

/**
 * Time of day under a drop point: `offsetY` px from the top of a day column that is
 * `heightPx` tall and covers [fromHour, 24). Snapped to 15 min, never later than 23:45.
 */
export function dropTimeFromOffset(offsetY: number, heightPx: number, fromHour: number): string {
  if (heightPx <= 0) return minutesToTime(fromHour * 60);
  const ratio = Math.min(1, Math.max(0, offsetY / heightPx));
  const minutes = fromHour * 60 + ratio * (DAY_END_MIN - fromHour * 60);
  const snapped = Math.round(minutes / DROP_SNAP_MIN) * DROP_SNAP_MIN;
  return minutesToTime(Math.min(snapped, DAY_END_MIN - DROP_SNAP_MIN));
}

/**
 * PATCH body for moving a to-do. `time`: undefined keeps the current time,
 * null makes it all-day, a string sets the start time.
 */
export function movePatch(date: string, time: string | null | undefined): { dueDate: string; dueTime?: string | null } {
  return time === undefined ? { dueDate: date } : { dueDate: date, dueTime: time };
}

/** Only dated to-dos appear; an item with a time gets a slot, one without is all-day. */
export function todoEvents(todos: readonly TodoItem[]): CalendarEvent[] {
  return todos.flatMap((todo) => {
    if (!todo.dueDate) return [];
    const end = todo.dueTime ? minutesToTime(timeToMinutes(todo.dueTime) + (todo.durationMin ?? DEFAULT_DURATION_MIN)) : null;
    return [
      {
        id: todo.id,
        title: todoLabel(todo),
        date: todo.dueDate,
        startTime: todo.dueTime,
        endTime: end,
        done: todo.status === "done",
        source: "todo" as const,
        href: null,
      },
    ];
  });
}

/** All-day entries first, then by start time, then title. */
export function eventsOnDay(events: readonly CalendarEvent[], date: string): CalendarEvent[] {
  return events
    .filter((e) => e.date === date)
    .sort((a, b) => {
      if ((a.startTime == null) !== (b.startTime == null)) return a.startTime == null ? -1 : 1;
      return (a.startTime ?? "").localeCompare(b.startTime ?? "") || a.title.localeCompare(b.title);
    });
}

/** The 7 dates (Monday first) of the week containing `date`. */
export function weekDates(date: string): string[] {
  const start = weekStartOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export type PositionedEvent = { event: CalendarEvent; topPct: number; heightPct: number; lane: number; lanes: number };

/**
 * Positions timed events of one day inside a grid covering [fromHour, toHour).
 * Overlapping events share the width through lanes (greedy column packing).
 */
export function layoutDay(events: readonly CalendarEvent[], fromHour: number, toHour: number): PositionedEvent[] {
  const span = (toHour - fromHour) * 60;
  const timed = events
    .filter((e): e is CalendarEvent & { startTime: string; endTime: string } => e.startTime != null && e.endTime != null)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const laneEnds: number[] = [];
  const placed = timed.map((event) => {
    const start = timeToMinutes(event.startTime);
    const end = Math.max(timeToMinutes(event.endTime), start + 15);
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = end;
    return { event, start, end, lane };
  });
  return placed.map(({ event, start, end, lane }) => {
    const from = Math.max(start, fromHour * 60);
    const to = Math.min(end, toHour * 60);
    return {
      event,
      topPct: ((from - fromHour * 60) / span) * 100,
      heightPct: (Math.max(to - from, 15) / span) * 100,
      lane,
      lanes: Math.max(laneEnds.length, 1),
    };
  });
}
