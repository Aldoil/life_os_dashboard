"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { addDays, monthWeeks, shiftMonth } from "@/features/sport/calculations";
import { formatDate, formatWeekday } from "@/features/sport/format";
import { CALENDAR_SOURCES, dropTimeFromOffset, eventsOnDay, layoutDay, movePatch, timeToMinutes, weekDates, type CalendarEvent, type CalendarSource } from "../calendar";

const PILL = "rounded-full border border-white/10 px-3 py-1.5 text-xs transition-colors hover:bg-white/10";
const HOUR_PX = 44;

type View = "week" | "month";

export function PlannerCalendar({
  events: allEvents,
  today,
  editable = false,
}: {
  events: CalendarEvent[];
  today: string;
  /** Allows dragging to-dos to another day/time. False in demo mode. */
  editable?: boolean;
}) {
  const t = useTranslations("planner.calendar");
  const locale = useLocale();
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState(today);
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<CalendarSource>>(new Set());

  const counts = useMemo(() => {
    const result: Record<CalendarSource, number> = { todo: 0, activity: 0, race: 0 };
    for (const e of allEvents) result[e.source] += 1;
    return result;
  }, [allEvents]);
  const events = useMemo(() => allEvents.filter((e) => !hidden.has(e.source)), [allEvents, hidden]);
  const toggleSource = (source: CalendarSource) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(source)) next.delete(source);
      else next.add(source);
      return next;
    });

  const month = cursor.slice(0, 7);
  const days = useMemo(() => weekDates(cursor), [cursor]);

  // Grid starts at 06:00 unless something earlier is scheduled in view.
  const fromHour = useMemo(() => {
    const earliest = days
      .flatMap((d) => eventsOnDay(events, d))
      .filter((e) => e.startTime)
      .map((e) => Math.floor(timeToMinutes(e.startTime!) / 60));
    return Math.min(6, ...earliest);
  }, [days, events]);
  const hours = Array.from({ length: 24 - fromHour }, (_, i) => fromHour + i);

  const step = (delta: number) =>
    setCursor(view === "week" ? addDays(cursor, delta * 7) : `${shiftMonth(month, delta)}-01`);

  const title =
    view === "month"
      ? new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-01T00:00:00Z`))
      : `${formatDate(days[0]!, locale, "short")} – ${formatDate(days[6]!, locale, "long")}`;

  /** Read-only entries (linked to details) use a dashed border so they are distinguishable from editable to-dos. */
  const movable = (e: CalendarEvent) => editable && e.source === "todo" && !e.done;

  /** Moves a to-do (only its own occurrence) to `date`; `time` as in `movePatch`. */
  async function move(id: string, date: string, time: string | null | undefined) {
    setDragId(null);
    const event = allEvents.find((e) => e.id === id);
    if (!event || event.source !== "todo") return;
    if (event.date === date && (time === undefined || time === event.startTime)) return;
    setMessage(null);
    try {
      const response = await fetch(`/api/v1/planner/todos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(movePatch(date, time)),
      });
      if (!response.ok) throw new Error("request failed");
      router.refresh();
    } catch {
      setMessage(t("moveError"));
    }
  }

  const dragProps = (e: CalendarEvent) =>
    movable(e)
      ? {
          draggable: true,
          onDragStart: (ev: React.DragEvent) => {
            ev.dataTransfer.setData("text/plain", e.id);
            ev.dataTransfer.effectAllowed = "move";
            setDragId(e.id);
          },
          onDragEnd: () => setDragId(null),
        }
      : {};
  const dropProps = (onDropId: (id: string, ev: React.DragEvent<HTMLElement>) => void) =>
    editable
      ? {
          onDragOver: (ev: React.DragEvent) => {
            if (dragId) ev.preventDefault();
          },
          onDrop: (ev: React.DragEvent<HTMLElement>) => {
            const id = dragId ?? ev.dataTransfer.getData("text/plain");
            if (!id) return;
            ev.preventDefault();
            onDropId(id, ev);
          },
        }
      : {};

  const chipClass = (e: CalendarEvent) =>
    `truncate rounded-md border px-1.5 py-0.5 text-[11px] ${e.href ? "border-dashed border-accent/60 bg-accent/10" : "border-white/15 bg-white/[0.12]"} ${e.done ? "line-through opacity-50" : ""} ${movable(e) ? "cursor-grab" : ""}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label={t("prev")} onClick={() => step(-1)} className={PILL}>‹</button>
          <button type="button" onClick={() => setCursor(today)} className={PILL}>{t("today")}</button>
          <button type="button" aria-label={t("next")} onClick={() => step(1)} className={PILL}>›</button>
          <h2 className="ml-2 text-lg font-light capitalize" aria-live="polite">{title}</h2>
        </div>
        <div role="group" aria-label={t("sourceFilter")} className="flex flex-wrap items-center gap-2 text-xs">
          {CALENDAR_SOURCES.map((source) => (
            <button
              key={source}
              type="button"
              aria-pressed={!hidden.has(source)}
              onClick={() => toggleSource(source)}
              className={`${PILL} ${hidden.has(source) ? "opacity-50" : "border-white/40 bg-white/15"}`}
            >
              {t(`source.${source}`)} <span className="tabular-nums opacity-60">{counts[source]}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label={t("viewLabel")} className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm">
          {(["week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`rounded-full px-4 py-1.5 ${view === v ? "bg-white/90 text-slate-900" : "text-foreground/70 hover:bg-white/10"}`}
            >
              {t(v)}
            </button>
          ))}
        </div>
      </div>

      {message ? <p role="alert" className="text-sm text-warning">{message}</p> : null}
      {editable ? <p className="text-[11px] text-foreground/45">{t("dragHint")}</p> : null}

      {view === "week" ? (
        <section className="overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.05] p-3 backdrop-blur-md" aria-label={t("weekGrid")}>
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-px text-xs">
              <div />
              {days.map((d) => (
                <div key={d} className={`px-2 pb-1 text-center ${d === today ? "text-white" : "text-foreground/60"}`}>
                  <span className="capitalize">{formatWeekday(d, locale)}</span>{" "}
                  <span className={`tabular-nums ${d === today ? "rounded-full bg-white/90 px-1.5 text-slate-900" : ""}`}>{Number(d.slice(8))}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-px border-y border-white/10 text-xs">
              <div className="py-1 text-[10px] text-foreground/45">{t("allDay")}</div>
              {days.map((d) => (
                <div
                  key={d}
                  data-testid={`allday-${d}`}
                  className="flex min-h-7 flex-col gap-0.5 border-l border-white/10 p-0.5"
                  {...dropProps((id) => move(id, d, null))}
                >
                  {eventsOnDay(events, d)
                    .filter((e) => !e.startTime)
                    .map((e) => (
                      e.href ? (
                        <a key={e.id} href={e.href} title={`${e.title} — ${t("openDetails")}`} className={`${chipClass(e)} hover:bg-accent/20`}>{e.title}</a>
                      ) : (
                        <span key={e.id} title={e.title} className={chipClass(e)} {...dragProps(e)}>{e.title}</span>
                      )
                    ))}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-px text-xs">
              <div>
                {hours.map((h) => (
                  <div key={h} style={{ height: HOUR_PX }} className="pr-1 text-right text-[10px] tabular-nums text-foreground/45">
                    {String(h).padStart(2, "0")}:00
                  </div>
                ))}
              </div>
              {days.map((d) => (
                <div
                  key={d}
                  data-testid={`day-${d}`}
                  className="relative border-l border-white/10"
                  style={{ height: hours.length * HOUR_PX }}
                  {...dropProps((id, ev) => {
                    const rect = ev.currentTarget.getBoundingClientRect();
                    void move(id, d, dropTimeFromOffset(ev.clientY - rect.top, rect.height, fromHour));
                  })}
                >
                  {hours.map((h, i) => (
                    <div key={h} className="absolute inset-x-0 border-t border-white/[0.07]" style={{ top: i * HOUR_PX }} />
                  ))}
                  {layoutDay(eventsOnDay(events, d), fromHour, 24).map(({ event, topPct, heightPct, lane, lanes }) => (
                    <div
                      key={event.id}
                      title={`${event.startTime}–${event.endTime} ${event.title}`}
                      {...dragProps(event)}
                      className={`absolute overflow-hidden rounded-lg border px-1.5 py-0.5 text-[11px] leading-tight ${movable(event) ? "cursor-grab" : ""} ${event.href ? "border-dashed border-accent/60 bg-accent/15" : "border-white/20 bg-white/[0.16]"} ${event.done ? "line-through opacity-50" : ""}`}
                      style={{ top: `${topPct}%`, height: `${heightPct}%`, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
                    >
                      {event.href ? (
                        <a href={event.href} aria-label={`${event.title} — ${t("openDetails")}`} className="block h-full hover:underline">
                          <span className="tabular-nums text-foreground/70">{event.startTime}</span> {event.title}
                        </a>
                      ) : (
                        <>
                          <span className="tabular-nums text-foreground/70">{event.startTime}</span> {event.title}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.05] p-3 backdrop-blur-md" aria-label={t("monthGrid")}>
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 gap-px pb-1 text-center text-xs capitalize text-foreground/60">
              {days.map((d) => (
                <div key={d}>{formatWeekday(d, locale)}</div>
              ))}
            </div>
            {monthWeeks(month).map((week) => (
              <div key={week[0]} className="grid grid-cols-7 gap-px">
                {week.map((d) => {
                  const list = eventsOnDay(events, d);
                  const inMonth = d.startsWith(month);
                  return (
                    <div
                      key={d}
                      role="button"
                      tabIndex={0}
                      data-testid={`cell-${d}`}
                      onClick={() => {
                        setCursor(d);
                        setView("week");
                      }}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter" || ev.key === " ") {
                          ev.preventDefault();
                          setCursor(d);
                          setView("week");
                        }
                      }}
                      {...dropProps((id) => move(id, d, undefined))}
                      className={`flex min-h-24 flex-col gap-0.5 rounded-xl border p-1.5 text-left text-xs transition-colors hover:bg-white/10 ${d === today ? "border-white/50" : "border-white/[0.07]"} ${inMonth ? "" : "opacity-40"}`}
                    >
                      <span className="tabular-nums text-foreground/70">{Number(d.slice(8))}</span>
                      {list.slice(0, 3).map((e) => (
                        <span key={e.id} className={chipClass(e)} {...dragProps(e)}>
                          {e.startTime ? `${e.startTime} ` : ""}
                          {e.title}
                        </span>
                      ))}
                      {list.length > 3 ? <span className="text-[11px] text-foreground/50">+{list.length - 3}</span> : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
