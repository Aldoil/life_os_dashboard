import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { getActiveWeatherLocation } from "@/features/weather/get-active-weather-location";

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const location = await getActiveWeatherLocation();

  return (
    <div className="flex max-w-3xl flex-col gap-2">
      <PageHero headline={t("title")} />
      <section className="rounded-3xl border border-white/10 bg-surface p-5">
        <h2 className="text-sm font-semibold">{t("basicsTitle")}</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/55">{t("timezone")}</dt>
            <dd>{location.timezone}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/55">{t("weekStart")}</dt>
            <dd>{t("monday")}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/55">{t("units")}</dt>
            <dd>{t("metric")}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-foreground/45">{t("g2Note")}</p>
      </section>
    </div>
  );
}