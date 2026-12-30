import { addDays, weekStartOf } from "@/features/sport/calculations";
import type { Habit, HabitCheckin } from "./types";

/** Dates (YYYY-MM-DD) checked for each habit; future dates are never counted. */
export function checkinMap(checkins: readonly HabitCheckin[], today: string): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const c of checkins) {
    if (c.localDate > today) continue;
    const set = map.get(c.habitId) ?? new Set<string>();
    set.add(c.localDate);
    map.set(c.habitId, set);
  }
  return map;
}

export function weekCount(dates: ReadonlySet<string>, weekStart: string): number {
  let n = 0;
  for (let i = 0; i < 7; i++) if (dates.has(addDays(weekStart, i))) n++;
  return n;
}

/** Check-ins required in a week for the habit to count as met (daily = 7). */
export function weeklyGoal(habit: Pick<Habit, "cadence" | "weeklyTarget">): number {
  return habit.cadence === "daily" ? 7 : (habit.weeklyTarget ?? 1);
}

export function weekMet(habit: Habit, dates: ReadonlySet<string>, weekStart: string): boolean {
  return weekCount(dates, weekStart) >= weeklyGoal(habit);
}

const MAX_LOOKBACK = 800;

/**
 * Current streak. Daily: consecutive checked days ending today (an unchecked
 * today does not break it until the day is over). Weekly: consecutive Monday-first
 * weeks meeting the target, ending with the current week (an unmet current week
 * does not break it yet). Computed from the check-ins we hold; older history is unknown.
 */
export function habitStreak(habit: Habit, dates: ReadonlySet<string>, today: string): number {
  let streak = 0;
  if (habit.cadence === "daily") {
    let day = dates.has(today) ? today : addDays(today, -1);
    for (let i = 0; i < MAX_LOOKBACK && dates.has(day); i++) {
      streak++;
      day = addDays(day, -1);
    }
    return streak;
  }
  const thisWeek = weekStartOf(today);
  let week = weekMet(habit, dates, thisWeek) ? thisWeek : addDays(thisWeek, -7);
  for (let i = 0; i < MAX_LOOKBACK / 7 && weekMet(habit, dates, week); i++) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

/** The last `n` dates ending today, oldest first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

/** Habits that still need a check-in today: daily and unchecked, or weekly with the week's target not met yet. */
export function dueToday(habits: readonly Habit[], map: Map<string, Set<string>>, today: string): Habit[] {
  const week = weekStartOf(today);
  return habits.filter((h) => {
    if (h.archived) return false;
    const dates = map.get(h.id) ?? new Set<string>();
    if (h.cadence === "daily") return !dates.has(today);
    return !dates.has(today) && !weekMet(h, dates, week);
  });
}
