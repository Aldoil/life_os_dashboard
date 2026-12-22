import { getTranslations } from "next-intl/server";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { formatDate } from "../format";
import { localToday } from "../get-sport-data";
import { readRecentTraining } from "../read-live-data";
import { ReadinessCard } from "./ReadinessCard";

/** Home dashboard readiness components: live Garmin data only. */
export async function ReadinessWidget({ locale }: { locale: string }) {
  const t = await getTranslations("sport");
  const today = localToday();
  const live =
    !isLocalPreviewMode() && process.env.GARMIN_PERSONAL_API_KEY
      ? await readRecentTraining(today)
      : null;
  if (!live || !live.ok || live.health.length === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-white/15 bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground/80">{t("readiness.title")}</h2>
        <p className="mt-2 text-sm text-foreground/50">
          {live && !live.ok ? t("loadError") : t("readiness.empty")}
        </p>
        <a href={`/${locale}/sport`} className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground">
          {t("stepsOpenSport")}
        </a>
      </section>
    );
  }
  const asOf = live.lastSuccessAt ? formatDate(live.lastSuccessAt.slice(0, 10), locale) : "—";
  return (
    <ReadinessCard
      health={live.health}
      activities={live.activities}
      today={today}
      coverageFrom={live.coverageFrom}
      footer={`${t("source")}: Garmin · ${asOf}`}
    />
  );
}
