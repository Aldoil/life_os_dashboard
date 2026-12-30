import "server-only";

import { buildDemoGoals } from "@/features/goals/demo-data";
import { readGoals } from "@/features/goals/read-goals";
import type { Goal } from "@/features/goals/types";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { addDays } from "@/features/sport/calculations";
import { buildDemoSportDataset } from "@/features/sport/demo-data";
import type { Activity, Race } from "@/features/sport/types";
import type { CalendarEvent } from "./calendar";
import { todoEvents } from "./calendar";
import { buildDemoTodos } from "./demo-data";
import { readSportItems } from "./read-sport-events";
import { readTodos } from "./read-todos";
import { activityEvents, raceEvents } from "./sport-events";
import type { TodoItem } from "./types";

/** Calendar window: recent past (recorded activities) to a year ahead (races). */
export const PAST_DAYS = 120;
export const FUTURE_DAYS = 365;

export type PlannerData =
  | { state: "unavailable"; preview: boolean }
  | {
      state: "ok";
      todos: TodoItem[];
      /** null when the goals read failed (never shown as "no goals"). */
      goals: Goal[] | null;
      events: CalendarEvent[];
      /** null when the Sport read failed — callers must say so, not show "nothing planned". */
      sport: { activities: Activity[]; races: Race[] } | null;
    };

/**
 * One loader for every planner view: to-dos plus read-only Sport entries.
 * Demo data is synthetic and never mixed with live data. Local preview has no
 * owner session, so RLS-protected data is unavailable there.
 */
export async function loadPlannerData(options: {
  demo: boolean;
  locale: string;
  today: string;
  /** Read Sport data at least from this date (e.g. a past week in the weekly review). */
  rangeFrom?: string;
}): Promise<PlannerData> {
  const { demo, locale, today } = options;
  const from = options.rangeFrom && options.rangeFrom < addDays(today, -PAST_DAYS) ? options.rangeFrom : addDays(today, -PAST_DAYS);
  const to = addDays(today, FUTURE_DAYS);
  const sportBase = `/${locale}/sport`;

  let todos: TodoItem[];
  let goals: Goal[] | null;
  let sport: { activities: Activity[]; races: Race[] } | null;
  if (demo) {
    todos = buildDemoTodos(today);
    goals = buildDemoGoals(today);
    const dataset = buildDemoSportDataset(today);
    sport = {
      activities: dataset.activities.filter((a) => a.localDate >= from && a.localDate <= to),
      races: dataset.races.filter((r) => r.raceDate >= from && r.raceDate <= to),
    };
  } else {
    if (isLocalPreviewMode()) return { state: "unavailable", preview: true };
    const live = await readTodos();
    if (live === null) return { state: "unavailable", preview: false };
    todos = live;
    goals = await readGoals();
    // Goals may reach back further than the calendar window (e.g. a yearly goal).
    const earliest = (goals ?? []).reduce((min, g) => (g.periodStart < min ? g.periodStart : min), from);
    sport = await readSportItems(earliest, to);
  }

  const events = [
    ...todoEvents(todos),
    ...(sport ? [...activityEvents(sport.activities, sportBase, demo), ...raceEvents(sport.races, sportBase, demo)] : []),
  ];
  return { state: "ok", todos, goals, events, sport };
}
