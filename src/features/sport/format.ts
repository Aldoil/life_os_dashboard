/** Presentation helpers. Unknown (null) renders as an em dash, never 0. */

export const EMPTY = "—";

export function formatDuration(totalSec: number | null): string {
  if (totalSec == null) return EMPTY;
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m} min`;
  return `${s}s`;
}

/** h:mm:ss clock, for race times and long efforts. */
export function formatClock(totalSec: number | null): string {
  if (totalSec == null) return EMPTY;
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export function formatPace(secPerKm: number | null): string {
  if (secPerKm == null) return EMPTY;
  const rounded = Math.round(secPerKm);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}

export function formatKm(meters: number | null, digits = 1): string {
  if (meters == null) return EMPTY;
  return (meters / 1000).toFixed(digits);
}

export function formatHours(hours: number | null): string {
  if (hours == null) return EMPTY;
  return hours.toFixed(1);
}

export function formatDate(date: string, locale: string, style: "short" | "long" = "short") {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    day: "numeric",
    month: style === "long" ? "long" : "short",
    ...(style === "long" ? { year: "numeric" } : {}),
  }).format(new Date(Date.UTC(y!, m! - 1, d)));
}

export function formatWeekday(date: string, locale: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(Date.UTC(y!, m! - 1, d)));
}

/** Goal times are always shown as h:mm:ss so "0:45:00" is never read as 45 seconds. */
export function formatTarget(totalSec: number | null): string {
  if (totalSec == null) return EMPTY;
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(rounded % 60).padStart(2, "0")}`;
}
