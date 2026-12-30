import { toZoned } from "@/lib/dates";
import { activityKind } from "@/features/sport/calculations";
import { kindEmoji } from "@/features/sport/sport-icons";
import type { Activity, Race } from "@/features/sport/types";
import { minutesToTime, timeToMinutes, type CalendarEvent } from "./calendar";

/** Shortest block drawn for a recorded activity so it stays visible/clickable. */
const MIN_BLOCK_MIN = 25;
const DEFAULT_ACTIVITY_MIN = 60;

function localClock(iso: string): string | null {
  const zoned = toZoned(iso);
  if (Number.isNaN(zoned.getTime())) return null;
  return `${String(zoned.getHours()).padStart(2, "0")}:${String(zoned.getMinutes()).padStart(2, "0")}`;
}

export function sportLink(sportBase: string, demo: boolean, params: Record<string, string>): string {
  const query = new URLSearchParams(params);
  if (demo) query.set("demo", "1");
  return `${sportBase}?${query.toString()}`;
}

/** Completed (recorded) activities as read-only timed entries linking to the Sport detail. */
export function activityEvents(activities: readonly Activity[], sportBase: string, demo: boolean): CalendarEvent[] {
  return activities.map((a) => {
    const start = localClock(a.startAt);
    const durationMin = Math.max(MIN_BLOCK_MIN, Math.round((a.elapsedSec ?? DEFAULT_ACTIVITY_MIN * 60) / 60));
    return {
      id: `activity:${a.id}`,
      title: `${kindEmoji(activityKind(a))} ${a.title}`,
      date: a.localDate,
      startTime: start,
      endTime: start ? minutesToTime(timeToMinutes(start) + durationMin) : null,
      done: false,
      source: "activity" as const,
      href: sportLink(sportBase, demo, { view: "activities", activity: a.id }),
    };
  });
}

/** Races (upcoming and past) as read-only all-day entries linking to the Sport races view. */
export function raceEvents(races: readonly Race[], sportBase: string, demo: boolean): CalendarEvent[] {
  return races.map((r) => ({
    id: `race:${r.id}`,
    title: `🏁 ${r.title}`,
    date: r.raceDate,
    startTime: null,
    endTime: null,
    done: false,
    source: "race" as const,
    href: sportLink(sportBase, demo, { view: "races" }),
  }));
}
