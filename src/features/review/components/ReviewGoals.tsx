"use client";

import { useTranslations } from "next-intl";
import { GoalProgressBar, usePeriodLabel, useProgressText } from "@/features/goals/components/GoalsBoard";
import type { Goal, GoalProgress } from "@/features/goals/types";

export function ReviewGoals({ goals }: { goals: Array<{ goal: Goal; progress: GoalProgress }> }) {
  const t = useTranslations("planner.goals");
  const progressText = useProgressText();
  const periodLabel = usePeriodLabel();
  return (
    <ul className="flex flex-col gap-3">
      {goals.map(({ goal, progress }) => (
        <li key={goal.id} className="text-sm">
          <p>
            🎯 {goal.title} <span className="text-[11px] text-foreground/50">· {t(`period.${goal.period}`)} {periodLabel(goal)}</span>
          </p>
          {goal.target != null ? (
            <div className="mt-1 flex flex-col gap-1">
              <GoalProgressBar ratio={progress.ratio} />
              <p className="text-xs tabular-nums text-foreground/65">{progressText(goal, progress)}</p>
            </div>
          ) : (
            <p className="text-xs text-foreground/65">{progressText(goal, progress)}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
