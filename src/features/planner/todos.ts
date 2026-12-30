import { addDays, shiftMonth, weekStartOf } from "@/features/sport/calculations";
import { distinctFolded, foldText } from "@/lib/text";
import { PRIORITY_RANK, type DatePreset, type TodoFilters, type TodoItem, type TodoRecurrence, type TodoSort } from "./types";

const collator = new Intl.Collator("pl", { sensitivity: "base" });

/** Trim, collapse spaces, drop empties and case-insensitive duplicates (first spelling wins). */
export function normalizePeople(raw: string[], max = 10): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    const name = entry.replace(/\s+/g, " ").trim();
    const key = foldText(name);
    if (!name || seen.has(key)) continue;
    seen.add(key);
    result.push(name);
    if (result.length >= max) break;
  }
  return result;
}

/** Title, else place, else the first line of the description (never empty for valid items). */
export function todoLabel(item: Pick<TodoItem, "title" | "place" | "description">): string {
  return item.title ?? item.place ?? item.description?.split("\n")[0] ?? "";
}

function advance(date: string, rule: Exclude<TodoRecurrence, "none">): string {
  if (rule === "daily") return addDays(date, 1);
  if (rule === "weekly") return addDays(date, 7);
  const day = Number(date.slice(8, 10));
  const month = shiftMonth(date.slice(0, 7), 1);
  const lastDay = Number(addDays(`${shiftMonth(month, 1)}-01`, -1).slice(8, 10));
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

/**
 * Due date of the next occurrence of a recurring to-do completed now.
 * Advances from the due date and skips dates that are already past, so a
 * weekly chore finished three weeks late does not reappear overdue.
 * Monthly clamps to the month length (31 Jan -> 28 Feb -> 28 Mar).
 */
export function nextOccurrence(dueDate: string, rule: Exclude<TodoRecurrence, "none">, today: string): string {
  let next = advance(dueDate, rule);
  for (let i = 0; i < 1000 && next <= today; i++) next = advance(next, rule);
  return next;
}

export function isOverdue(item: Pick<TodoItem, "status" | "dueDate">, today: string): boolean {
  return item.status !== "done" && item.dueDate != null && item.dueDate < today;
}

/**
 * Open items first, done items last (most recently completed first).
 * - "due": dated items by date, then time, then priority (high first); undated after, newest first.
 * - "priority": by priority (high first), then dated before undated and by date/time.
 */
export function sortTodos(items: TodoItem[], mode: TodoSort = "due"): TodoItem[] {
  const group = (item: TodoItem) => (item.status === "done" ? 2 : item.dueDate ? 0 : 1);
  const byPriority = (a: TodoItem, b: TodoItem) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
  const byDateTime = (a: TodoItem, b: TodoItem) =>
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || (a.dueTime ?? "").localeCompare(b.dueTime ?? "");
  return [...items].sort((a, b) => {
    const ga = group(a);
    const gb = group(b);
    if (ga === 2 && gb === 2) return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
    if (ga === 2 || gb === 2) return ga - gb;
    if (mode === "priority") {
      return byPriority(a, b) || ga - gb || byDateTime(a, b) || b.createdAt.localeCompare(a.createdAt);
    }
    if (ga !== gb) return ga - gb;
    if (ga === 0) return byDateTime(a, b) || byPriority(a, b);
    return byPriority(a, b) || b.createdAt.localeCompare(a.createdAt);
  });
}

export function filterTodos(items: TodoItem[], filters: TodoFilters): TodoItem[] {
  const person = filters.person ? foldText(filters.person) : null;
  const category = filters.category ? foldText(filters.category) : null;
  const place = filters.place ? foldText(filters.place) : null;
  return items.filter((item) => {
    if (filters.status === "open" && item.status === "done") return false;
    if (filters.status === "in_progress" && item.status !== "in_progress") return false;
    if (filters.status === "done" && item.status !== "done") return false;
    if (filters.priority && item.priority !== filters.priority) return false;
    if (category && (item.category ? foldText(item.category) : null) !== category) return false;
    if (filters.from || filters.to) {
      if (!item.dueDate) return false;
      if (filters.from && item.dueDate < filters.from) return false;
      if (filters.to && item.dueDate > filters.to) return false;
    }
    if (place && (item.place ? foldText(item.place) : null) !== place) return false;
    if (person && !item.people.some((p) => foldText(p) === person)) return false;
    return true;
  });
}

function distinct(values: string[]): string[] {
  return distinctFolded(values, collator.compare);
}

export const distinctCategories = (items: TodoItem[]) =>
  distinct(items.flatMap((i) => (i.category ? [i.category] : [])));

export const distinctPlaces = (items: TodoItem[]) =>
  distinct(items.flatMap((i) => (i.place ? [i.place] : [])));

export const distinctPeople = (items: TodoItem[]) => distinct(items.flatMap((i) => i.people));

export function countByStatus(items: TodoItem[]) {
  const done = items.filter((i) => i.status === "done").length;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  return { open: items.length - done, inProgress, done, all: items.length };
}

/** Inclusive range for a quick date filter; weeks run Monday to Sunday, months are calendar months. */
export function datePresetRange(preset: DatePreset, today: string): { from: string; to: string } {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "tomorrow": {
      const tomorrow = addDays(today, 1);
      return { from: tomorrow, to: tomorrow };
    }
    case "thisWeek": {
      const monday = weekStartOf(today);
      return { from: monday, to: addDays(monday, 6) };
    }
    case "nextWeek": {
      const monday = addDays(weekStartOf(today), 7);
      return { from: monday, to: addDays(monday, 6) };
    }
    case "thisMonth": {
      const month = today.slice(0, 7);
      return { from: `${month}-01`, to: addDays(`${shiftMonth(month, 1)}-01`, -1) };
    }
  }
}

/** The preset matching an exact range, if any (to highlight the active chip). */
export function activePreset(filters: Pick<TodoFilters, "from" | "to">, presets: DatePreset[], today: string) {
  return (
    presets.find((preset) => {
      const range = datePresetRange(preset, today);
      return range.from === filters.from && range.to === filters.to;
    }) ?? null
  );
}
