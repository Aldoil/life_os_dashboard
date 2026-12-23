export const TODO_STATUSES = ["todo", "done"] as const;
export type TodoStatus = (typeof TODO_STATUSES)[number];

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
  status: TodoStatus;
  completedAt: string | null;
  createdAt: string;
};

export type TodoStatusFilter = "open" | "done" | "all";

export type TodoFilters = {
  status: TodoStatusFilter;
  category: string | null;
  person: string | null;
  place: string | null;
  /** Inclusive date range on `dueDate`; items without a date never match an active range. */
  from: string | null;
  to: string | null;
};

export const DATE_PRESETS = ["today", "tomorrow", "thisWeek", "nextWeek", "thisMonth"] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];
