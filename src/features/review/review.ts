import { activityKind, addDays, weekStartOf } from "@/features/sport/calculations";
import type { Activity } from "@/features/sport/types";
import type { CalendarEvent } from "@/features/planner/calendar";
import { checkinMap, weekCount, weekMet, weeklyGoal } from "@/features/habits/habits";
import type { Habit, HabitCheckin } from "@/features/habits/types";
import type { Goal, GoalProgress } from "@/features/goals/types";
import { toZoned } from "@/lib/dates";
import type { TodoItem } from "@/features/planner/types";

export type WeeklyReview = {
  weekStart: string;
  weekEnd: string;
  isCurrentWeek: boolean;
  tasks: {
    completed: TodoItem[];
    /** Open items that were due in the week (not completed). */
    stillOpen: TodoItem[];
  };
  goals: Array<{ goal: Goal; progress: GoalProgress }>;
  /** null = the Sport read failed (never shown as "no training"). */
  training: null | {
    count: number;
    durationSec: number;
    runningDistanceM: number;
    activeDays: number;
  };
  habits: Array<{ habit: Habit; count: number; goal: number; met: boolean }>;
  upcoming: CalendarEvent[];
  upcomingFrom: string;
  upcomingTo: string;
};

function localDateOf(iso: string): string {
  const z = toZoned(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`;
}

/** Normalises any date to the Monday of its week. */
export function reviewWeekStart(date: string): string {
  return weekStartOf(date);
}

export function buildWeeklyReview(input: {
  weekStart: string;
  today: string;
  todos: readonly TodoItem[];
  goals: readonly Goal[];
  goalProgress: Record<string, GoalProgress>;
  activities: readonly Activity[] | null;
  habits: readonly Habit[];
  checkins: readonly HabitCheckin[];
  events: readonly CalendarEvent[];
}): WeeklyReview {
  const weekStart = weekStartOf(input.weekStart);
  const weekEnd = addDays(weekStart, 6);
  const inWeek = (date: string) => date >= weekStart && date <= weekEnd;

  const completed = input.todos
    .filter((t) => t.status === "done" && t.completedAt != null && inWeek(localDateOf(t.completedAt)))
    .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""));
  const stillOpen = input.todos
    .filter((t) => t.status !== "done" && t.dueDate != null && inWeek(t.dueDate))
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  const goals = input.goals
    .filter((g) => g.status !== "archived" && g.periodStart <= weekEnd && g.periodEnd >= weekStart)
    .map((goal) => ({ goal, progress: input.goalProgress[goal.id] ?? { actual: null, ratio: null, reason: null } }));

  let training: WeeklyReview["training"] = null;
  if (input.activities) {
    const week = input.activities.filter((a) => inWeek(a.localDate));
    training = {
      count: week.length,
      durationSec: week.reduce((s, a) => s + (a.elapsedSec ?? 0), 0),
      runningDistanceM: week.filter((a) => activityKind(a) === "running").reduce((s, a) => s + (a.distanceM ?? 0), 0),
      activeDays: new Set(week.map((a) => a.localDate)).size,
    };
  }

  // Only check-ins up to today count; a future week therefore shows 0, which is real (nothing can be checked yet).
  const map = checkinMap(input.checkins, input.today);
  const habits = input.habits
    .filter((h) => !h.archived)
    .map((habit) => {
      const dates = map.get(habit.id) ?? new Set<string>();
      return { habit, count: weekCount(dates, weekStart), goal: weeklyGoal(habit), met: weekMet(habit, dates, weekStart) };
    });

  const isCurrentWeek = inWeek(input.today);
  const upcomingFrom = weekEnd < input.today ? addDays(weekEnd, 1) : addDays(input.today, 1);
  const upcomingTo = addDays(weekEnd, 7);
  const upcoming = input.events
    .filter((e) => e.date >= upcomingFrom && e.date <= upcomingTo && !e.done)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? ""));

  return { weekStart, weekEnd, isCurrentWeek, tasks: { completed, stillOpen }, goals, training, habits, upcoming, upcomingFrom, upcomingTo };
}
