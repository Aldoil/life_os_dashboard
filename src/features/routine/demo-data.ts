import { addDays } from "@/features/sport/calculations";
import type { Routine, RoutineCheckin } from "./types";

/** Synthetic demo routines + completions relative to `today` (never persisted). */
export function buildDemoRoutines(today: string): { routines: Routine[]; checkins: RoutineCheckin[] } {
  const r = (id: string, title: string, weekdays: number[], startTime: string | null): Routine => ({
    id: `demo-routine-${id}`, title, weekdays, startTime, archived: false, createdAt: "2026-01-01T00:00:00Z",
  });
  const routines = [
    r("morning", "Demo: poranne rozciąganie", [1, 2, 3, 4, 5, 6, 7], "07:00"),
    r("plan", "Demo: plan dnia", [1, 2, 3, 4, 5], "08:30"),
    r("review", "Demo: przegląd tygodnia", [7], null),
  ];
  const checkins: RoutineCheckin[] = [1, 2].map((d) => ({ routineId: "demo-routine-morning", localDate: addDays(today, -d) }));
  return { routines, checkins };
}
