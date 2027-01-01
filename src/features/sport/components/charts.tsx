"use client";

import { useState } from "react";
import { addDays, daysBetween } from "../calculations";
import { formatDuration } from "../format";
import { BigNumber, GlassCard } from "@/components/ui/glass";

export { BigNumber, GlassCard };

export function ProgressRing({
  fraction,
  center,
  caption,
  label,
  segments,
}: {
  fraction: number | null;
  center: string;
  caption: string;
  label: string;
  /** Optional colored parts, each a fraction of the full ring (summing to <= 1). */
  segments?: Array<{ fraction: number; color: string }>;
}) {
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const value = fraction == null ? 0 : Math.min(Math.max(fraction, 0), 1);
  return (
    <div className="relative mx-auto h-40 w-40" role="img" aria-label={label}>
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="9" />
        {segments && segments.length > 0 ? (
          (() => {
            let start = 0;
            return segments.map((seg, i) => {
              const length = Math.max(Math.min(seg.fraction, 1 - start), 0) * circumference;
              const offset = -start * circumference;
              start += seg.fraction;
              return (
                <circle
                  key={i}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="9"
                  strokeDasharray={`${Math.max(length - 1.5, 0)} ${circumference}`}
                  strokeDashoffset={offset}
                />
              );
            });
          })()
        ) : (
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${circumference * value} ${circumference}`}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-light tabular-nums">{center}</span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-foreground/50">
          {caption}
        </span>
      </div>
    </div>
  );
}

export type ValueKind = "number" | "pace" | "hours";

function formatValue(value: number, kind: ValueKind, unit: string, digits: number) {
  if (kind === "pace") {
    const total = Math.round(value);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} /km`;
  }
  if (kind === "hours") {
    const minutes = Math.round(value * 60);
    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
  }
  return `${value.toFixed(digits)}${unit ? ` ${unit}` : ""}`;
}

function Tooltip({
  leftPct,
  topPct,
  flipUp = false,
  children,
}: {
  leftPct: number;
  flipUp?: boolean;
  /** When set, the tooltip is placed inside the chart (below this point) instead of above it. */
  topPct?: number;
  children: React.ReactNode;
}) {
  const clamped = Math.min(Math.max(leftPct, 14), 86);
  return (
    <div
      role="tooltip"
      className={`pointer-events-none absolute z-20 min-w-[8.5rem] -translate-x-1/2 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-xs shadow-xl backdrop-blur ${
        topPct == null ? "bottom-full mb-2" : flipUp ? "-translate-y-full -mt-1" : "mt-1"
      }`}
      style={topPct == null ? { left: `${clamped}%` } : { left: `${clamped}%`, top: `${topPct}%` }}
    >
      {children}
    </div>
  );
}

/**
 * Line chart that breaks (does not interpolate) across missing values.
 * Hover/focus/touch shows the value and date of the nearest point.
 */
export function Sparkline({
  values,
  labels,
  color = "#ffffff",
  height = 90,
  baseline,
  label,
  area = true,
  kind = "number",
  unit = "",
  digits = 0,
  missingLabel = "—",
}: {
  values: Array<number | null>;
  /** Parallel to values: text shown in the tooltip (e.g. a date). */
  labels?: string[];
  color?: string;
  height?: number;
  baseline?: number | null;
  label: string;
  area?: boolean;
  kind?: ValueKind;
  unit?: string;
  digits?: number;
  missingLabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 300;
  const known = values.filter((v): v is number => v != null);
  if (known.length < 2) {
    return <div className="rounded-xl bg-white/[0.04]" style={{ height }} />;
  }
  const lo = Math.min(...known, baseline ?? Infinity);
  const hi = Math.max(...known, baseline ?? -Infinity);
  const span = Math.max(hi - lo, 1);
  const pad = 6;
  const x = (i: number) => pad + (i / Math.max(values.length - 1, 1)) * (width - pad * 2);
  const y = (v: number) => pad + ((hi - v) / span) * (height - pad * 2);

  const segments: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [];
  values.forEach((v, i) => {
    if (v == null) {
      if (current.length) segments.push(current);
      current = [];
    } else {
      current.push([x(i), y(v)]);
    }
  });
  if (current.length) segments.push(current);

  function indexAt(clientX: number, rect: DOMRect) {
    const ratio = (clientX - rect.left) / rect.width;
    const svgX = ratio * width;
    const i = Math.round(((svgX - pad) / (width - pad * 2)) * (values.length - 1));
    return Math.min(Math.max(i, 0), values.length - 1);
  }

  const hoverValue = hover != null ? values[hover] : null;

  return (
    <div className="relative">
      {hover != null ? (
        <Tooltip leftPct={(x(hover) / width) * 100}>
          <p className="text-foreground/60">{labels?.[hover] ?? `#${hover + 1}`}</p>
          <p className="text-sm tabular-nums">
            {hoverValue != null ? formatValue(hoverValue, kind, unit, digits) : missingLabel}
          </p>
        </Tooltip>
      ) : null}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        className="w-full touch-none"
        onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
        onPointerDown={(e) => setHover(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
      >
        {baseline != null ? (
          <line x1={pad} x2={width - pad} y1={y(baseline)} y2={y(baseline)} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 4" />
        ) : null}
        {segments.map((segment, index) => {
          const line = segment.map(([sx, sy], i) => `${i === 0 ? "M" : "L"} ${sx} ${sy}`).join(" ");
          return (
            <g key={index}>
              {area && segment.length > 1 ? (
                <path
                  d={`${line} L ${segment.at(-1)![0]} ${height - pad} L ${segment[0]![0]} ${height - pad} Z`}
                  fill={color}
                  opacity="0.12"
                />
              ) : null}
              <path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {hover != null ? (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad} y2={height - pad} stroke="rgba(255,255,255,0.35)" />
            {hoverValue != null ? (
              <circle cx={x(hover)} cy={y(hoverValue)} r="4" fill={color} stroke="rgba(0,0,0,0.5)" />
            ) : null}
          </g>
        ) : null}
      </svg>
    </div>
  );
}

export type BarSegment = { key: string; label: string; value: number; color: string };

export type BarItem = {
  label: string;
  /** Longer text for the tooltip header (e.g. a full date). */
  title?: string;
  value: number | null;
  highlight?: boolean;
  /** Stacked parts; only pass when every part is known and they sum to value. */
  segments?: BarSegment[];
  /** Extra tooltip lines, e.g. "Score 81". */
  details?: string[];
};

/**
 * Bar chart with hover/focus tooltip. Items with segments render stacked and
 * list each part in the tooltip; an optional legend explains the colors.
 */
export function BarColumns({
  items,
  height = 150,
  unit,
  kind = "number",
  digits = 1,
  legend,
  labelEvery = 1,
  missingLabel = "—",
}: {
  items: BarItem[];
  height?: number;
  unit: string;
  kind?: ValueKind;
  digits?: number;
  legend?: Array<{ label: string; color: string }>;
  labelEvery?: number;
  missingLabel?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...items.map((i) => i.value ?? 0), 0.0001);
  const activeItem = active != null ? items[active] : null;
  const compact = items.length > 14;
  return (
    <div>
      <div className="relative">
        {activeItem ? (
          <Tooltip leftPct={(((active ?? 0) + 0.5) / items.length) * 100}>
            <p className="text-foreground/60">{activeItem.title ?? activeItem.label}</p>
            <p className="text-sm tabular-nums">
              {activeItem.value != null ? formatValue(activeItem.value, kind, unit, digits) : missingLabel}
            </p>
            {activeItem.segments?.map((seg) => (
              <p key={seg.key} className="mt-0.5 flex items-center gap-2 tabular-nums text-foreground/80">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: seg.color }} />
                <span className="flex-1">{seg.label}</span>
                <span>{formatValue(seg.value, kind, unit, digits)}</span>
              </p>
            ))}
            {activeItem.details?.map((line) => (
              <p key={line} className="mt-0.5 text-foreground/65">
                {line}
              </p>
            ))}
          </Tooltip>
        ) : null}
        <div
          className={`flex items-end ${compact ? "gap-0.5" : "gap-2"}`}
          style={{ height: height + 22 }}
          onMouseLeave={() => setActive(null)}
        >
          {items.map((item, index) => (
            <div
              key={`${item.label}-${index}`}
              tabIndex={0}
              role="img"
              aria-label={`${item.title ?? item.label}: ${item.value != null ? formatValue(item.value, kind, unit, digits) : missingLabel}`}
              onMouseEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(index)}
              className="flex h-full min-w-0 flex-1 basis-0 cursor-default flex-col items-center justify-end gap-1.5 rounded-lg outline-none focus-visible:ring-1 focus-visible:ring-white/50"
            >
              <div className="flex w-full items-end" style={{ height }}>
                {item.value == null ? (
                  <div className="w-full border-t border-dashed border-white/25" />
                ) : (
                  <div
                    className={`flex w-full flex-col-reverse overflow-hidden rounded-lg transition-opacity ${
                      active != null && active !== index ? "opacity-60" : ""
                    } ${item.segments ? "" : item.highlight ? "bg-white" : "bg-white/70"}`}
                    style={{ height: Math.max((item.value / max) * height, item.value > 0 ? 4 : 0) }}
                  >
                    {item.segments?.map((seg) => (
                      <div
                        key={seg.key}
                        style={{ background: seg.color, height: `${(seg.value / item.value!) * 100}%` }}
                      />
                    ))}
                  </div>
                )}
              </div>
              {/* Label is taken out of flow so a long label never widens its column. */}
              <span className="relative h-3 w-full text-[10px] leading-3 text-foreground/50">
                {index % labelEvery === 0 ? (
                  <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap">{item.label}</span>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      </div>
      {legend ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-foreground/60">
          {legend.map((entry) => (
            <li key={entry.label} className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: entry.color }} />
              {entry.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function HBars({
  items,
}: {
  items: Array<{ label: string; value: number; display: string }>;
}) {
  const max = Math.max(...items.map((i) => i.value), 0.0001);
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label} className="grid grid-cols-[112px_1fr_64px] items-center gap-3 text-sm">
          <span className="truncate text-foreground/75">{item.label}</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <span
              className="block h-full rounded-full bg-white/85"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </span>
          <span className="text-right tabular-nums text-foreground/80">{item.display}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Per-category comparison of two periods on one row: a solid bar for the
 * current period and a muted bar for the previous one, with both values.
 */
export function CompareBars({
  rows,
  currentLabel,
  previousLabel,
}: {
  rows: Array<{ label: string; current: number; previous: number; currentText: string; previousText: string }>;
  currentLabel: string;
  previousLabel: string;
}) {
  const max = Math.max(...rows.flatMap((r) => [r.current, r.previous]), 0.0001);
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-foreground/60">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-white" />
          {currentLabel}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-white/35" />
          {previousLabel}
        </li>
      </ul>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li
            key={row.label}
            title={`${currentLabel}: ${row.currentText} · ${previousLabel}: ${row.previousText}`}
            className="grid grid-cols-[112px_1fr_88px] items-center gap-3 text-sm"
          >
            <span className="truncate text-foreground/75">{row.label}</span>
            <span className="space-y-1">
              <span className="block h-1.5 overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full bg-white" style={{ width: `${(row.current / max) * 100}%` }} />
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full bg-white/35" style={{ width: `${(row.previous / max) * 100}%` }} />
              </span>
            </span>
            <span className="text-right text-xs tabular-nums leading-snug">
              <span className="block text-foreground/90">{row.currentText}</span>
              <span className="block text-foreground/45">{row.previousText}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** GitHub-style year heatmap, minutes per day, with hover tooltip. */
export function YearHeatmap({
  minutesByDate,
  from,
  toExclusive,
  label,
  minutesLabel = "min",
  noActivityLabel = "—",
}: {
  minutesByDate: Map<string, number>;
  /** First day (inclusive) and end (exclusive) of the window, YYYY-MM-DD. */
  from: string;
  toExclusive: string;
  label: string;
  minutesLabel?: string;
  noActivityLabel?: string;
}) {
  const [hover, setHover] = useState<{ date: string; col: number; row: number } | null>(null);
  const cell = 12;
  const gap = 3;
  const first = from;
  const startDow = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const total = Math.max(1, daysBetween(from, toExclusive));
  const weeks = Math.ceil((startDow + total) / 7);
  const max = Math.max(...minutesByDate.values(), 1);
  const cells: React.ReactNode[] = [];
  for (let i = 0; i < total; i += 1) {
    const date = addDays(first, i);
    const col = Math.floor((i + startDow) / 7);
    const row = (i + startDow) % 7;
    const minutes = minutesByDate.get(date);
    const opacity = minutes == null ? 0.06 : 0.25 + (minutes / max) * 0.75;
    cells.push(
      <rect
        key={date}
        x={col * (cell + gap)}
        y={row * (cell + gap)}
        width={cell}
        height={cell}
        rx="3"
        fill="white"
        opacity={opacity}
        stroke={hover?.date === date ? "#ff7a45" : "none"}
        strokeWidth="1.5"
        onMouseEnter={() => setHover({ date, col, row })}
      />,
    );
  }
  const hoverMinutes = hover ? minutesByDate.get(hover.date) : null;
  return (
    <div className="overflow-x-auto">
      <div className="relative min-w-[640px]" onMouseLeave={() => setHover(null)}>
        {hover ? (
          <Tooltip
            leftPct={(((hover.col + 0.5) * (cell + gap)) / (weeks * (cell + gap))) * 100}
            topPct={(hover.row >= 3 ? hover.row / 7 : (hover.row + 1) / 7) * 100}
            flipUp={hover.row >= 3}
          >
            <p className="text-foreground/60">{hover.date}</p>
            <p className="text-sm tabular-nums">
              {hoverMinutes != null ? `${Math.round(hoverMinutes)} ${minutesLabel}` : noActivityLabel}
            </p>
          </Tooltip>
        ) : null}
        <svg
          viewBox={`0 0 ${weeks * (cell + gap)} ${7 * (cell + gap)}`}
          role="img"
          aria-label={label}
          className="h-auto w-full"
        >
          {cells}
        </svg>
      </div>
    </div>
  );
}

/** Time in HR zones from seconds per zone (Z1..Z5). */
export function ZoneBars({
  zoneSec,
}: {
  zoneSec: number[];
}) {
  const total = zoneSec.reduce((a, b) => a + b, 0);
  return (
    <ul className="space-y-2.5">
      {zoneSec.map((sec, i) => {
        const pct = total > 0 ? Math.round((sec / total) * 100) : 0;
        return (
          <li key={i} className="grid grid-cols-[28px_1fr_92px] items-center gap-3 text-sm">
            <span className="text-foreground/65">Z{i + 1}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-white/85" style={{ width: `${pct}%` }} />
            </span>
            <span className="text-right tabular-nums text-foreground/80">
              {formatDuration(sec)} · {pct}%
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export type BatteryDay = {
  label: string;
  title: string;
  start: number | null;
  end: number | null;
  /** Preformatted lines for the tooltip (times, charged/drained). */
  details: string[];
};

const BATTERY_START = "#ffffff";
const BATTERY_END = "#fb923c";

/**
 * Per-day Body Battery range: white dot = first sample of the day, orange dot =
 * last sample, the bar between them shows the day's net change. Days without
 * a measurement stay empty (dashed), never interpolated.
 */
export function BodyBatteryDays({
  items,
  height = 130,
  labelEvery = 7,
  startLabel,
  endLabel,
  missingLabel = "—",
}: {
  items: BatteryDay[];
  height?: number;
  labelEvery?: number;
  startLabel: string;
  endLabel: string;
  missingLabel?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const activeItem = active != null ? items[active] : null;
  const y = (value: number) => (value / 100) * (height - 8) + 4;
  return (
    <div>
      <div className="relative">
        {activeItem ? (
          <Tooltip leftPct={(((active ?? 0) + 0.5) / items.length) * 100}>
            <p className="text-foreground/60">{activeItem.title}</p>
            {activeItem.start == null && activeItem.end == null ? (
              <p className="text-sm">{missingLabel}</p>
            ) : (
              <>
                <p className="flex items-center gap-2 tabular-nums">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: BATTERY_START }} />
                  <span className="flex-1">{startLabel}</span>
                  <span>{activeItem.start ?? "—"}</span>
                </p>
                <p className="flex items-center gap-2 tabular-nums">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: BATTERY_END }} />
                  <span className="flex-1">{endLabel}</span>
                  <span>{activeItem.end ?? "—"}</span>
                </p>
              </>
            )}
            {activeItem.details.map((line) => (
              <p key={line} className="mt-0.5 text-foreground/65">
                {line}
              </p>
            ))}
          </Tooltip>
        ) : null}
        <div className="relative" style={{ height: height + 22 }} onMouseLeave={() => setActive(null)}>
          {[0, 50, 100].map((tick) => (
            <div
              key={tick}
              className="pointer-events-none absolute left-0 right-0 border-t border-white/[0.07]"
              style={{ bottom: 22 + y(tick) }}
            >
              <span className="absolute -top-2 right-0 text-[9px] text-foreground/35">{tick}</span>
            </div>
          ))}
          <div className={`absolute inset-x-0 top-0 flex ${items.length > 14 ? "gap-0.5" : "gap-2"}`} style={{ height: height + 22 }}>
            {items.map((item, index) => {
              const hasStart = item.start != null;
              const hasEnd = item.end != null;
              const lo = hasStart && hasEnd ? Math.min(item.start!, item.end!) : null;
              const hi = hasStart && hasEnd ? Math.max(item.start!, item.end!) : null;
              return (
                <div
                  key={`${item.label}-${index}`}
                  tabIndex={0}
                  role="img"
                  aria-label={`${item.title}: ${startLabel} ${item.start ?? missingLabel}, ${endLabel} ${item.end ?? missingLabel}`}
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(index)}
                  className="relative min-w-0 flex-1 basis-0 cursor-default rounded-lg outline-none focus-visible:ring-1 focus-visible:ring-white/50"
                >
                  <div className="absolute inset-x-0 top-0" style={{ height }}>
                    {!hasStart && !hasEnd ? (
                      <div className="absolute inset-x-0 bottom-0 border-t border-dashed border-white/25" />
                    ) : null}
                    {lo != null && hi != null ? (
                      <div
                        className={`absolute left-1/2 w-1.5 -translate-x-1/2 rounded-full bg-white/25 transition-opacity ${
                          active != null && active !== index ? "opacity-50" : ""
                        }`}
                        style={{ bottom: y(lo), height: Math.max(y(hi) - y(lo), 2) }}
                      />
                    ) : null}
                    {hasStart ? (
                      <span
                        className="absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 translate-y-1/2 rounded-full"
                        style={{ bottom: y(item.start!), background: BATTERY_START }}
                      />
                    ) : null}
                    {hasEnd ? (
                      <span
                        className="absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 translate-y-1/2 rounded-full"
                        style={{ bottom: y(item.end!), background: BATTERY_END }}
                      />
                    ) : null}
                  </div>
                  <span className="absolute bottom-0 left-0 right-0 h-3 text-[10px] leading-3 text-foreground/50">
                    {index % labelEvery === 0 ? (
                      <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap">{item.label}</span>
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-foreground/60">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: BATTERY_START }} />
          {startLabel}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: BATTERY_END }} />
          {endLabel}
        </li>
      </ul>
    </div>
  );
}
