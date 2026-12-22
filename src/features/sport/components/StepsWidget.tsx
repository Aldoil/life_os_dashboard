import { getTranslations } from "next-intl/server";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { formatDate } from "../format";
import { localToday } from "../get-sport-data";
import { readRecentHealth } from "../read-live-data";
import { StepsCard } from "./StepsCard";

/** Home dashboard steps widget: live Garmin data only, otherwise an honest empty state. */
export async function StepsWidget({ locale }: { locale: string }) {
  const t = await getTranslations("sport");
  const today = localToday();
  const live =
    !isLocalPreviewMode() && process.env.GARMIN_PERSONAL_API_KEY
      ? await readRecentHealth(today, 14)
      : null;

  if (!live || !live.ok || !live.days.some((d) => d.steps != null)) {
    return (
      <section className="rounded-3xl border border-dashed border-white/15 bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground/80">{t("steps")}</h2>
        <p className="mt-2 text-sm text-foreground/50">
          {live && !live.ok ? t("loadError") : t("stepsWidgetEmpty")}
        </p>
        <a
          href={`/${locale}/sport`}
          className="mt-3 inline-block text-xs text-foreground/70 underline underline-offset-4 hover:text-foreground"
        >
          {t("stepsOpenSport")}
        </a>
      </section>
    );
  }

  const asOf = live.lastSuccessAt ? formatDate(live.lastSuccessAt.slice(0, 10), locale) : "—";
  return (
    <StepsCard
      health={live.days}
      today={today}
      locale={locale}
      footer={`${t("source")}: Garmin · ${asOf}`}
    />
  );
}
