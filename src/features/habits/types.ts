export const HABIT_CADENCES = ["daily", "weekly"] as const;
export type HabitCadence = (typeof HABIT_CADENCES)[number];

/** A daily habit wants a check-in every day; a weekly one `weeklyTarget` (1-7) check-ins per Monday-first week. */
export type Habit = {
  id: string;
  title: string;
  cadence: HabitCadence;
  weeklyTarget: number | null;
  archived: boolean;
  createdAt: string;
};

export type HabitCheckin = { habitId: string; localDate: string };
