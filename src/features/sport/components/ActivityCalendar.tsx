"use client";

import { useState } from "react";

export type CalendarActivity = {
  id: string;
  title: string;
  emoji: string;
  sportLabel: string;
  /** Preformatted, e.g. "1h 05m · 12.4 km". */
  summary: string;
  href: string;
};

export type CalendarDay = {
  date: string;
  dayNum: number;
  inMonth: boolean;
  isToday: boolean;
  longDate: string;
  items: CalendarActivity[];
  /** Preformatted day totals; null when nothing was recorded. */
  total: string | null;
};

const MAX_EMOJI = 3;

/**
 * Month calendar of activities (Monday first). Each day shows one emoji per
 * sport, total time and distance; hover/focus shows the activities and a click
 * pins the day's details below. Strings are preformatted by the server.
 */
export function ActivityCalendar({
  weeks,
  weekdays,
  initialDate,
  emptyDay,
  hint,
}: {
  weeks: CalendarDay[][];
  weekdays: string[];
  initialDate: string | null;
  emptyDay: string;
  hint: string;
}) {
  const [selected, setSelected] = useState<string | null>(initialDate);
  const [hover, setHover] = useState<string | null>(null);

  const all = weeks.flat();
  const selectedDay = all.find((d) => d.date === selected) ?? null;
  const hoverIndex = hover ? all.findIndex((d) => d.date === hover) : -1;
  const hoverDay = hoverIndex >= 0 ? all[hoverIndex]! : null;
  const col = hoverIndex >= 0 ? hoverIndex % 7 : 0;
  const row = hoverIndex >= 0 ? Math.floor(hoverIndex / 7) : 0;
  const flipUp = row >= weeks.length - 2;

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center text-[11px] uppercase tracking-wider text-foreground/45">
        {weekdays.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        {hoverDay && hoverDay.items.length > 0 ? (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-20 w-60 max-w-[70vw] rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-xs shadow-xl backdrop-blur"
            style={{
              left: `${Math.min(Math.max(((col + 0.5) / 7) * 100, 18), 82)}%`,
              top: `${((flipUp ? row : row + 1) / weeks.length) * 100}%`,
              transform: `translateX(-50%) ${flipUp ? "translateY(-100%)" : ""}`,
              marginTop: flipUp ? -4 : 4,
            }}
          >
            <p className="text-foreground/60">{hoverDay.longDate}</p>
            {hoverDay.items.map((item) => (
              <p key={item.id} className="mt-1">
                <span aria-hidden>{item.emoji}</span> {item.title}
                <span className="block pl-5 tabular-nums text-foreground/65">{item.summary}</span>
              </p>
            ))}
          </div>
        ) : null}
        <div className="grid grid-cols-7 gap-1.5">
          {all.map((day) => {
            const kinds = [...new Map(day.items.map((i) => [i.emoji, i])).values()];
            const shown = kinds.slice(0, MAX_EMOJI);
            const extra = kinds.length - shown.length;
            const active = selected === day.date;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelected(day.date)}
                onMouseEnter={() => setHover(day.date)}
                onFocus={() => setHover(day.date)}
                onBlur={() => setHover(null)}
                aria-pressed={active}
                aria-label={`${day.longDate}${day.items.length ? `: ${day.items.map((i) => `${i.sportLabel} ${i.summary}`).join(", ")}` : ""}`}
                className={`flex min-h-[4.75rem] flex-col justify-between rounded-2xl border p-1.5 text-left outline-none transition-colors focus-visible:ring-1 focus-visible:ring-white/60 sm:min-h-[6rem] sm:p-2 ${
                  active
                    ? "border-white/40 bg-white/15"
                    : "border-white/10 bg-white/[0.04] hover:bg-white/[0.09]"
                } ${day.inMonth ? "" : "opacity-35"}`}
              >
                <span
                  className={`text-xs tabular-nums ${
                    day.isToday
                      ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-slate-900"
                      : "text-foreground/60"
                  }`}
                >
                  {day.dayNum}
                </span>
                <span className="flex flex-wrap gap-x-0.5 text-base leading-tight sm:text-lg" aria-hidden>
                  {shown.map((item) => (
                    <span key={item.emoji}>{item.emoji}</span>
                  ))}
                  {extra > 0 ? <span className="self-center text-[10px] text-foreground/55">+{extra}</span> : null}
                </span>
                <span className="truncate text-[10px] tabular-nums text-foreground/60 sm:text-[11px]">
                  {day.total ?? " "}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 border-t border-white/10 pt-3" aria-live="polite">
        {selectedDay ? (
          <>
            <p className="text-[11px] uppercase tracking-wider text-foreground/45">{selectedDay.longDate}</p>
            {selectedDay.items.length ? (
              <ul className="mt-2 space-y-1">
                {selectedDay.items.map((item) => (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2 text-sm hover:bg-white/[0.07]"
                    >
                      <span className="min-w-0 truncate">
                        <span aria-hidden>{item.emoji}</span> {item.title}
                        <span className="ml-2 text-xs text-foreground/50">{item.sportLabel}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-foreground/70">{item.summary}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-foreground/55">{emptyDay}</p>
            )}
          </>
        ) : (
          <p className="text-sm text-foreground/55">{hint}</p>
        )}
      </div>
    </div>
  );
}
