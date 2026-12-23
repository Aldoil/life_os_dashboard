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
  status: TodoStatus;
  completedAt: string | null;
  createdAt: string;
};

export type TodoStatusFilter = "open" | "done" | "all";

export type TodoFilters = {
  status: TodoStatusFilter;
  category: string | null;
  person: string | null;
};
