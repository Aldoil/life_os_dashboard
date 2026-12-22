import { getTranslations } from "next-intl/server";
import { GlassCard } from "@/components/ui/glass";
import { readinessInputs } from "../calculations";
import { EMPTY, formatDuration } from "../format";
import type { Activity, HealthDay } from "../types";

function sleepBand(score: number | null) {
  if (score == null) return null;
  if (score >= 90) return "excellent";
  if (score >= 80) return "good";
  if (score >= 60) return "fair";
  return "poor";
}

function stressBand(value: number | null) {
  if (value == null) return null;
  if (value <= 25) return "rest";
  if (value <= 50) return "low";
  if (value <= 75) return "medium";
  return "high";
}

/**
 * Training-readiness style overview from fields the Garmin Personal API exposes.
 * Garmin's own Training Readiness / Acute Load / Recovery Time are not available
 * there, so there is deliberately no composite score.
 */
export async function ReadinessCard({
  health,
  activities,
  today,
  coverageFrom,
  footer,
  className,
}: {
  health: HealthDay[];
  activities: Activity[];
  today: string;
  coverageFrom: string | null;
  footer: string;
  className?: string;
}) {
  const t = await getTranslations("sport");
  const r = readinessInputs(health, activities, today, coverageFrom);

  const hrvKey = r.hrv?.status ? r.hrv.status.toLowerCase() : null;
  const hrvLabel = hrvKey && t.has(`readiness.hrvStatus.${hrvKey}` as never) ? t(`readiness.hrvStatus.${hrvKey}` as never) : (r.hrv?.status ?? null);
  const sBand = sleepBand(r.sleep?.score ?? null);
  const stBand = stressBand(r.stress7.value);

  const cells: Array<{ label: string; value: string; sub: string | null }> = [
    {
      label: t("readiness.sleep"),
      value: sBand ? t(`readiness.sleepBand.${sBand}` as never) : r.sleep?.sec != null ? formatDuration(r.sleep.sec) : EMPTY,
      sub: r.sleep ? [r.sleep.score != null ? t("score", { score: r.sleep.score }) : null, r.sleep.sec != null ? formatDuration(r.sleep.sec) : null].filter(Boolean).join(" · ") : t("noMeasurement"),
    },
    {
      label: t("readiness.hrv"),
      value: hrvLabel ?? EMPTY,
      sub: r.hrv?.ms != null ? `${r.hrv.ms} ms` : t("noMeasurement"),
    },
    {
      label: t("readiness.recentSleep"),
      value: r.sleep7.hours != null ? `${r.sleep7.hours.toFixed(1)} h` : EMPTY,
      sub: t("avgN", { n: r.sleep7.n }),
    },
    {
      label: t("readiness.recentStress"),
      value: stBand ? t(`readiness.stressBand.${stBand}` as never) : EMPTY,
      sub: r.stress7.value != null ? `${Math.round(r.stress7.value)} · ${t("avgN", { n: r.stress7.n })}` : t("noMeasurement"),
    },
    {
      label: t("readiness.load7"),
      value: r.load7 && r.load7.withLoad > 0 ? String(Math.round(r.load7.sum)) : EMPTY,
      sub:
        r.loadRatio != null
          ? t("readiness.loadRatio", { pct: Math.round(r.loadRatio * 100) })
          : r.load7 && r.load7.withLoad > 0
            ? t("readiness.loadNoBaseline")
            : t("noMeasurement"),
    },
    {
      label: t("restingHr"),
      value: r.restingHr ? `${r.restingHr.latest} bpm` : EMPTY,
      sub:
        r.restingHr?.delta != null
          ? t("readiness.rhrDelta", { delta: `${r.restingHr.delta > 0 ? "+" : ""}${r.restingHr.delta.toFixed(1)}`, n: r.restingHr.n })
          : t("noMeasurement"),
    },
  ];

  return (
    <GlassCard title={t("readiness.title")} badge={t("readiness.badge")} footer={`${footer} · ${t("readiness.note")}`} className={className}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        {cells.map((cell) => (
          <div key={cell.label}>
            <dd className="text-xl font-light">{cell.value}</dd>
            <dt className="text-[11px] uppercase tracking-wider text-foreground/50">{cell.label}</dt>
            {cell.sub ? <p className="text-[11px] text-foreground/40">{cell.sub}</p> : null}
          </div>
        ))}
      </dl>
    </GlassCard>
  );
}
