import type { TodoFilters, TodoItem } from "./types";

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
  return items.filter((item) => {
    if (filters.status === "open" && item.status !== "todo") return false;
    if (filters.status === "done" && item.status !== "done") return false;
    if (category && item.category?.toLocaleLowerCase("pl") !== category) return false;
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

export const distinctPeople = (items: TodoItem[]) => distinct(items.flatMap((i) => i.people));

export function countByStatus(items: TodoItem[]) {
  const done = items.filter((i) => i.status === "done").length;
  return { open: items.length - done, done, all: items.length };
}
