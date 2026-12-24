export const TODO_STATUSES = ["todo", "in_progress", "done"] as const;
export type TodoStatus = (typeof TODO_STATUSES)[number];

export const TODO_PRIORITIES = ["low", "normal", "high"] as const;
export type TodoPriority = (typeof TODO_PRIORITIES)[number];

export const TODO_RECURRENCES = ["none", "daily", "weekly", "monthly"] as const;
export type TodoRecurrence = (typeof TODO_RECURRENCES)[number];

/** Higher number = more important. */
export const PRIORITY_RANK: Record<TodoPriority, number> = { low: 0, normal: 1, high: 2 };

/**
 * A local to-do / place to visit. Every field except `status` is optional;
 * unknown stays null (an item without a date never appears on a calendar).
 */
export type TodoItem = {
  id: string;
  title: string | null;
  description: string | null;
  people: string[];
  category: string | null;
  place: string | null;
  /** Local calendar date (YYYY-MM-DD) or null. */
  dueDate: string | null;
  /** Optional time of day (HH:MM); only meaningful together with a date. */
  dueTime: string | null;
  priority: TodoPriority;
  /** Repeats after completion (needs a due date). */
  recurrence: TodoRecurrence;
  /** Length in minutes for a timed item; null = default block in the calendar. */
  durationMin: number | null;
  /** Optional link to a planner goal. */
  goalId: string | null;
  status: TodoStatus;
  completedAt: string | null;
  createdAt: string;
};

/** "open" = to do + in progress. */
export type TodoStatusFilter = "open" | "in_progress" | "done" | "all";

export type TodoSort = "due" | "priority";

export type TodoFilters = {
  status: TodoStatusFilter;
  /** Optional: only items with this priority. */
  priority?: TodoPriority | null;
  category: string | null;
  person: string | null;
  place: string | null;
  /** Inclusive date range on `dueDate`; items without a date never match an active range. */
  from: string | null;
  to: string | null;
};

export const DATE_PRESETS = ["today", "tomorrow", "thisWeek", "nextWeek", "thisMonth"] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];
