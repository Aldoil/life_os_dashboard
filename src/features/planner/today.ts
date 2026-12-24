import { differenceInCalendarDays, parseISO } from "date-fns";
import { eventsOnDay, type CalendarEvent } from "./calendar";
import { PRIORITY_RANK, type TodoItem } from "./types";

/** Open to-dos due today or earlier (overdue), most urgent first. Undated items never appear. */
export function dueTodayOrOverdue(items: readonly TodoItem[], today: string): TodoItem[] {
  return items
    .filter((i) => i.status !== "done" && i.dueDate != null && i.dueDate <= today)
    .sort(
      (a, b) =>
        (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
        (a.dueTime ?? "99:99").localeCompare(b.dueTime ?? "99:99") ||
        PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority],
    );
}

/**
 * Top priorities for today: among open items due today/overdue, by priority
 * (high first), then in-progress before to-do, then oldest deadline.
 */
export function topPriorities(items: readonly TodoItem[], today: string, limit = 3): TodoItem[] {
  return dueTodayOrOverdue(items, today)
    .sort(
      (a, b) =>
        PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
        Number(b.status === "in_progress") - Number(a.status === "in_progress") ||
        (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
        (a.dueTime ?? "99:99").localeCompare(b.dueTime ?? "99:99"),
    )
    .slice(0, limit);
}

/** Today's agenda from every calendar source: all-day first, then by time. */
export function agendaFor(events: readonly CalendarEvent[], today: string): CalendarEvent[] {
  return eventsOnDay(events, today);
}

export function daysUntil(date: string, today: string): number {
  return differenceInCalendarDays(parseISO(date), parseISO(today));
}
