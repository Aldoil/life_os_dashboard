"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { GlassCard } from "@/components/ui/glass";
import { checkinKey, checkinSet, dayProgress, routinesFor } from "../routine";
import type { Routine, RoutineCheckin } from "../types";
import { Details, putRoutineCheckin } from "./RoutineBoard";

/** Today's routine checklist (Today view). `routines` null = the read failed. */
export function RoutineToday({ routines, checkins, today, editable, href, sourceLabel }: {
  routines: Routine[] | null; checkins: RoutineCheckin[]; today: string; editable: boolean; href: string; sourceLabel: string;
}) {
  const t = useTranslations("planner.routine");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const done = checkinSet(checkins);
  const list = routines ? routinesFor(routines, today) : [];
  const progress = routines ? dayProgress(routines, done, today) : null;

  return (
    <GlassCard title={t("todayTitle")} badge={progress ? `${progress.done}/${progress.total}` : null} footer={`${sourceLabel} · ${t("freshness")}`}>
      {routines === null ? <p className="text-sm text-foreground/60">{t("loadError")}</p> : list.length === 0 ? (
        <p className="text-sm text-foreground/60">{routines.length === 0 ? t("empty") : t("nothingToday")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {list.map((r) => {
            const isDone = done.has(checkinKey(r.id, today));
            return (
              <li key={r.id} className="flex items-center gap-3 py-1 text-sm">
                <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${t("markDone")}: ${r.title}`} disabled={!editable || busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(false);
                    const ok = await putRoutineCheckin(r.id, today, !isDone).catch(() => false);
                    setBusy(false);
                    if (ok) router.refresh();
                    else setError(true);
                  }}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] disabled:cursor-not-allowed ${isDone ? "border-transparent bg-white/90 text-slate-900" : "border-white/35 hover:bg-white/15"}`}>
                  {isDone ? "✓" : ""}
                </button>
                <div className="min-w-0">
                  <span className={isDone ? "text-foreground/45 line-through" : ""}>{r.startTime ? <span className="mr-2 tabular-nums text-foreground/55">{r.startTime}</span> : null}{r.title}</span>
                  <Details notes={r.notes} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error ? <p role="alert" className="mt-2 text-xs text-danger">{t("saveError")}</p> : null}
      <a href={href} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">{t("openRoutine")}</a>
    </GlassCard>
  );
}
