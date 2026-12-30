import "server-only";

import { createClient } from "@/lib/supabase/server";
import { normalizePeople } from "./todos";
import type { TodoItem } from "./types";

type Row = Record<string, unknown>;

const str = (value: unknown) => (typeof value === "string" && value ? value : null);

export function mapTodoRow(row: Row): TodoItem {
  return {
    id: String(row.id),
    title: str(row.title),
    description: str(row.description),
    people: Array.isArray(row.people)
      ? normalizePeople(row.people.filter((p): p is string => typeof p === "string"))
      : [],
    category: str(row.category),
    place: str(row.place),
    dueDate: str(row.due_date),
    dueTime: str(row.due_time)?.slice(0, 5) ?? null,
    recurrence: row.recurrence === "daily" || row.recurrence === "weekly" || row.recurrence === "monthly" ? row.recurrence : "none",
    durationMin: typeof row.duration_min === "number" ? row.duration_min : null,
    goalId: typeof row.goal_id === "string" ? row.goal_id : null,
    priority: row.priority === "low" || row.priority === "high" ? row.priority : "normal",
    status: row.status === "done" ? "done" : row.status === "in_progress" ? "in_progress" : "todo",
    completedAt: str(row.completed_at),
    createdAt: String(row.created_at),
  };
}

/** Reads the owner's items through RLS; null on failure (never a fake empty list). */
export async function readTodos(): Promise<TodoItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("todo_items")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error || !data) return null;
  return (data as Row[]).map(mapTodoRow);
}
