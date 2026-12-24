import { addDays } from "@/features/sport/calculations";
import type { Habit, HabitCheckin } from "./types";

/** Synthetic demo habits + check-ins relative to `today` (never persisted). */
export function buildDemoHabits(today: string): { habits: Habit[]; checkins: HabitCheckin[] } {
  const habit = (id: string, title: string, cadence: Habit["cadence"], weeklyTarget: number | null): Habit => ({
    id, title, cadence, weeklyTarget, archived: false, createdAt: "2026-01-01T00:00:00Z",
  });
  const habits = [
    habit("demo-habit-water", "Demo: 2 l wody", "daily", null),
    habit("demo-habit-stretch", "Demo: rozciąganie", "weekly", 3),
  ];
  // Water: checked the previous 4 days but not today yet; stretching: twice this stretch of days.
  const checkins: HabitCheckin[] = [
    ...[1, 2, 3, 4].map((d) => ({ habitId: "demo-habit-water", localDate: addDays(today, -d) })),
    { habitId: "demo-habit-stretch", localDate: addDays(today, -1) },
    { habitId: "demo-habit-stretch", localDate: addDays(today, -3) },
  ];
  return { habits, checkins };
}
