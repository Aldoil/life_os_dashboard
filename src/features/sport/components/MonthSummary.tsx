"use client";

import { useState } from "react";
import { EMPTY, formatDuration, formatKm } from "../format";

export type MonthKind = {
  key: string;
  label: string;
  emoji: string;
  count: number;
  elapsedSec: number;
  /** Activities with a known duration / distance / elevation (unknown is not zero). */
  elapsedKnown: number;
  distanceM: number;
  distanceKnown: number;
  elevationM: number;
  elevationKnown: number;
  /** Local dates (YYYY-MM-DD) on which this kind was trained. */
  dates: string[];
};

export type MonthSummaryLabels = {
  sessions: string;
  time: string;
  distance: string;
  activeDays: string;
  elevation: string;
  bySport: string;
  hint: string;
  clear: string;
  filtered: string;
};

/**
 * Month totals plus a per-sport time breakdown. Clicking sports filters the
 * totals to the selection (multi-select, same logic for one or many); the
 * remaining sports are greyed out. No selection = all sports.
 */
export function MonthSummary({ kinds, labels }: { kinds: MonthKind[]; labels: MonthSummaryLabels }) {
  const [selected, setSelected] = useState<string[]>([]);
  const active = selected.length > 0 ? kinds.filter((k) => selected.includes(k.key)) : kinds;
  const maxSec = Math.max(...kinds.map((k) => k.elapsedSec), 1);

  const sum = (pick: (k: MonthKind) => number) => active.reduce((total, k) => total + pick(k), 0);
  const known = (pick: (k: MonthKind) => number) => sum(pick) > 0;
  const days = new Set(active.flatMap((k) => k.dates)).size;

  const stats: Array<[string, string]> = [
    [labels.sessions, String(sum((k) => k.count))],
    [labels.time, known((k) => k.elapsedKnown) ? formatDuration(sum((k) => k.elapsedSec)) : EMPTY],
    [labels.distance, known((k) => k.distanceKnown) ? `${formatKm(sum((k) => k.distanceM), 1)} km` : EMPTY],
    [labels.activeDays, String(days)],
    [labels.elevation, known((k) => k.elevationKnown) ? `${Math.round(sum((k) => k.elevationM))} m` : EMPTY],
  ];

  const toggle = (key: string) =>
    setSelected((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[auto_1fr]">
      <dl className="grid grid-cols-2 gap-x-10 gap-y-4 sm:grid-cols-4 md:grid-cols-2">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] uppercase tracking-wider text-foreground/45">{label}</dt>
            <dd className="mt-0.5 text-2xl font-light tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-[11px] uppercase tracking-wider text-foreground/45">{labels.bySport}</p>
          {selected.length > 0 ? (
            <button
              type="button"
              onClick={() => setSelected([])}
              className="rounded-full border border-white/10 px-3 py-1 text-xs hover:bg-white/10"
            >
              {labels.clear} ({selected.length})
            </button>
          ) : (
            <span className="text-[11px] text-foreground/40">{labels.hint}</span>
          )}
        </div>
        <ul className="space-y-1" aria-label={labels.filtered}>
          {kinds.map((kind) => {
            const on = selected.includes(kind.key);
            const dimmed = selected.length > 0 && !on;
            return (
              <li key={kind.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(kind.key)}
                  className={`grid w-full grid-cols-[132px_1fr_92px] items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm outline-none transition focus-visible:ring-1 focus-visible:ring-white/50 ${
                    on ? "bg-white/15" : "hover:bg-white/[0.07]"
                  } ${dimmed ? "opacity-40 grayscale" : ""}`}
                >
                  <span className="truncate text-foreground/80">
                    <span aria-hidden>{kind.emoji}</span> {kind.label}
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full bg-white/85"
                      style={{ width: `${(kind.elapsedSec / maxSec) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-xs tabular-nums text-foreground/80">
                    {formatDuration(kind.elapsedSec)} · {kind.count}×
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
