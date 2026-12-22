import { getTranslations } from "next-intl/server";
import { BigNumber, GlassCard } from "@/components/ui/glass";
import { calendarDays } from "../calculations";
import { formatDate, formatKm } from "../format";
import type { HealthDay } from "../types";
import { BarColumns } from "./charts";

/**
 * Daily steps (Garmin daily summary): latest known day with goal progress and a
 * 14-day bar chart. Days without data stay empty - never shown as zero.
 */
export async function StepsCard({
  health,
  today,
  locale,
  footer,
  className,
}: {
  health: HealthDay[];
  today: string;
  locale: string;
  footer: string;
  className?: string;
}) {
  const t = await getTranslations("sport");
  const series = calendarDays(health, today, 14);
  const latest = [...series].reverse().find((d) => d.day?.steps != null) ?? null;
  const steps = latest?.day?.steps ?? null;
  const goal = latest?.day?.stepGoal ?? null;
  const pct = steps != null && goal != null ? Math.round((steps / goal) * 100) : null;
  const number = new Intl.NumberFormat(locale);

  return (
    <GlassCard
      title={t("steps")}
      badge={latest && latest.date !== today ? t("stepsAsOf", { date: formatDate(latest.date, locale) }) : null}
      footer={footer}
      className={className}
    >
      <div className="flex items-end justify-between gap-4">
        <BigNumber
          value={steps != null ? number.format(steps) : "—"}
          sub={
            goal != null
              ? t("stepsGoal", { goal: number.format(goal), pct: pct ?? 0 })
              : steps != null
                ? t("stepsNoGoal")
                : t("stepsNoData")
          }
        />
        <p className="pb-1 text-right text-xs text-foreground/55">
          {t("stepsDistance")}
          <span className="block text-lg tabular-nums text-foreground/85">
            {latest?.day?.stepDistanceM != null ? `${formatKm(latest.day.stepDistanceM, 1)} km` : "—"}
          </span>
        </p>
      </div>
      {pct != null ? (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label={t("steps")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(pct, 100)}
        >
          <div className="h-full rounded-full bg-white/90" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      ) : null}
      <p className="mb-2 mt-5 text-[11px] uppercase tracking-wider text-foreground/45">{t("stepsLast14")}</p>
      <BarColumns
        unit=""
        digits={0}
        height={90}
        missingLabel={t("noMeasurement")}
        items={series.map((d) => {
          const s = d.day?.steps ?? null;
          const g = d.day?.stepGoal ?? null;
          return {
            label: formatDate(d.date, locale, "short").replace(/\s?\d{4}$/, ""),
            title: formatDate(d.date, locale, "long"),
            value: s,
            highlight: s != null && g != null && s >= g,
            details: [
              ...(g != null ? [t("stepsGoalShort", { goal: number.format(g) })] : []),
              ...(d.day?.stepDistanceM != null ? [`${t("stepsDistance")}: ${formatKm(d.day.stepDistanceM, 1)} km`] : []),
            ],
          };
        })}
        labelEvery={3}
      />
      <p className="mt-2 text-[11px] text-foreground/45">{t("stepsLegend")}</p>
    </GlassCard>
  );
}
