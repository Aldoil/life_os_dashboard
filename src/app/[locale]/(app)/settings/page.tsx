import { getTranslations } from "next-intl/server";
import { DEFAULT_WEATHER_LOCATION_ID } from "@/features/weather/locations";

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  const tWeather = await getTranslations("weather");

  return (
    <div className="flex max-w-lg flex-col gap-4">
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold">{t("basicsTitle")}</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/55">{t("defaultCity")}</dt>
            <dd>{tWeather(`cities.${DEFAULT_WEATHER_LOCATION_ID}`)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/55">{t("timezone")}</dt>
            <dd>Europe/Warsaw</dd>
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