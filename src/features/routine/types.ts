/** ISO weekday: 1 = Monday ... 7 = Sunday (week starts Monday). */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** A routine repeats on its weekdays forever; unknown start time stays null. */
export type Routine = {
  id: string;
  title: string;
  weekdays: number[];
  /** "HH:MM" local time, or null for "any time that day". */
  startTime: string | null;
  /** Longer description (steps, products, details); null = none. */
  notes: string | null;
  archived: boolean;
  createdAt: string;
};

export type RoutineCheckin = { routineId: string; localDate: string };

export const ROUTINE_LOOKBACK_DAYS = 120;
