import { startOfWeek, endOfWeek, isWithinInterval, parseISO } from "date-fns";
import { TZDate } from "@date-fns/tz";

/**
 * Canonical timezone/week-start helpers. Per AGENTS.md: "no bare JS date
 * parsing of local date strings" — every local-date computation must go
 * through here so Europe/Warsaw DST transitions and the Monday week start
 * (docs/01_PRODUCT.md fixed decision) are handled in exactly one place.
 */

export const DEFAULT_TIME_ZONE = "Europe/Warsaw";
export const WEEK_STARTS_ON = 1 as const; // Monday

/** Interpret a date/time as wall-clock time in the given IANA time zone. */
export function toZoned(date: Date | string, timeZone = DEFAULT_TIME_ZONE): TZDate {
  const base = typeof date === "string" ? parseISO(date) : date;
  return new TZDate(base, timeZone);
}

/** Monday 00:00 local time for the week containing `date`. */
export function weekStart(date: Date | string, timeZone = DEFAULT_TIME_ZONE): TZDate {
  return startOfWeek(toZoned(date, timeZone), { weekStartsOn: WEEK_STARTS_ON }) as TZDate;
}

/** Sunday 23:59:59.999 local time for the week containing `date`. */
export function weekEnd(date: Date | string, timeZone = DEFAULT_TIME_ZONE): TZDate {
  return endOfWeek(toZoned(date, timeZone), { weekStartsOn: WEEK_STARTS_ON }) as TZDate;
}

/** Whether `date` falls within the Monday-start local week containing `reference`. */
export function isInLocalWeek(
  date: Date | string,
  reference: Date | string,
  timeZone = DEFAULT_TIME_ZONE,
): boolean {
  const target = toZoned(date, timeZone);
  return isWithinInterval(target, {
    start: weekStart(reference, timeZone),
    end: weekEnd(reference, timeZone),
  });
}

/**
 * Strict `YYYY-MM-DD` validation — rejects "2024-02-30" style invalid dates.
 * Deliberately avoids relying on `date-fns/parseISO`'s own overflow
 * behaviour (which can silently roll an invalid day into the next month
 * instead of producing an Invalid Date) and instead round-trips through
 * `Date.UTC` components explicitly.
 */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const LOCAL_DATETIME = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Converts a `YYYY-MM-DDTHH:mm` wall-clock value (a datetime-local input) in `timeZone`
 * to a UTC ISO string. Returns null for malformed input.
 */
export function zonedLocalToIso(local: string, timeZone = DEFAULT_TIME_ZONE): string | null {
  const match = LOCAL_DATETIME.exec(local);
  if (!match || !isValidIsoDate(match[1]!)) return null;
  const [year, month, day] = match[1]!.split("-").map(Number);
  // TZDate#toISOString keeps the zone offset; a plain Date gives the canonical UTC form.
  return new Date(new TZDate(year!, month! - 1, day!, Number(match[2]), Number(match[3]), 0, timeZone).getTime()).toISOString();
}

/** Inverse of `zonedLocalToIso`: a UTC instant as `YYYY-MM-DDTHH:mm` wall-clock time in `timeZone`. */
export function isoToZonedLocal(iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  const z = toZoned(iso, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}T${pad(z.getHours())}:${pad(z.getMinutes())}`;
}
