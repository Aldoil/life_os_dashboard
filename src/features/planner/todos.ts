import { addDays, shiftMonth, weekStartOf } from "@/features/sport/calculations";
import type { DatePreset, TodoFilters, TodoItem } from "./types";

const collator = new Intl.Collator("pl", { sensitivity: "base" });

/** Trim, collapse spaces, drop empties and case-insensitive duplicates (first spelling wins). */
export function normalizePeople(raw: string[], max = 10): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    const name = entry.replace(/\s+/g, " ").trim();
    const key = name.toLocaleLowerCase("pl");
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

export function isOverdue(item: Pick<TodoItem, "status" | "dueDate">, today: string): boolean {
  return item.status === "todo" && item.dueDate != null && item.dueDate < today;
}

/**
 * Open items first: dated ones by date (overdue naturally first), then undated
 * (newest first); done items last, most recently completed first.
 */
export function sortTodos(items: TodoItem[]): TodoItem[] {
  const rank = (item: TodoItem) => (item.status === "done" ? 2 : item.dueDate ? 0 : 1);
  return [...items].sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank !== 0) return byRank;
    if (rank(a) === 0) {
      const byDate = a.dueDate!.localeCompare(b.dueDate!);
      if (byDate !== 0) return byDate;
      const byTime = (a.dueTime ?? "").localeCompare(b.dueTime ?? "");
      if (byTime !== 0) return byTime;
    }
    if (rank(a) === 2) {
      return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function filterTodos(items: TodoItem[], filters: TodoFilters): TodoItem[] {
  const person = filters.person?.toLocaleLowerCase("pl") ?? null;
  const category = filters.category?.toLocaleLowerCase("pl") ?? null;
  const place = filters.place?.toLocaleLowerCase("pl") ?? null;
  return items.filter((item) => {
    if (filters.status === "open" && item.status !== "todo") return false;
    if (filters.status === "done" && item.status !== "done") return false;
    if (category && item.category?.toLocaleLowerCase("pl") !== category) return false;
    if (filters.from || filters.to) {
      if (!item.dueDate) return false;
      if (filters.from && item.dueDate < filters.from) return false;
      if (filters.to && item.dueDate > filters.to) return false;
    }
    if (place && item.place?.toLocaleLowerCase("pl") !== place) return false;
    if (person && !item.people.some((p) => p.toLocaleLowerCase("pl") === person)) return false;
    return true;
  });
}

function distinct(values: string[]): string[] {
  const byKey = new Map<string, string>();
  for (const value of values) {
    const key = value.toLocaleLowerCase("pl");
    if (!byKey.has(key)) byKey.set(key, value);
  }
  return [...byKey.values()].sort(collator.compare);
}

export const distinctCategories = (items: TodoItem[]) =>
  distinct(items.flatMap((i) => (i.category ? [i.category] : [])));

export const distinctPlaces = (items: TodoItem[]) =>
  distinct(items.flatMap((i) => (i.place ? [i.place] : [])));

export const distinctPeople = (items: TodoItem[]) => distinct(items.flatMap((i) => i.people));

export function countByStatus(items: TodoItem[]) {
  const done = items.filter((i) => i.status === "done").length;
  return { open: items.length - done, done, all: items.length };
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
