import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Reminder } from "./types";

type Row = Record<string, unknown>;

export function mapReminderRow(row: Row): Reminder {
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    remindAt: new Date(String(row.remind_at)).toISOString(),
    status: row.status === "done" ? "done" : row.status === "dismissed" ? "dismissed" : "pending",
  };
}

/** Pending reminders at or before `now` (the in-app "due" list). Null on failure. */
export async function readDueReminders(now = new Date()): Promise<Reminder[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planner_reminders")
    .select("*")
    .eq("status", "pending")
    .lte("remind_at", now.toISOString())
    .order("remind_at", { ascending: true })
    .limit(50);
  if (error || !data) return null;
  return (data as Row[]).map(mapReminderRow);
}

/** Pending reminders plus the 50 most recent finished ones. Null on failure (never a fake empty list). */
export async function readReminders(): Promise<Reminder[] | null> {
  const supabase = await createClient();
  const [pending, finished] = await Promise.all([
    supabase.from("planner_reminders").select("*").eq("status", "pending").order("remind_at", { ascending: true }).limit(500),
    supabase.from("planner_reminders").select("*").neq("status", "pending").order("remind_at", { ascending: false }).limit(50),
  ]);
  if (pending.error || finished.error) return null;
  return [...(pending.data as Row[]), ...(finished.data as Row[])].map(mapReminderRow);
}
