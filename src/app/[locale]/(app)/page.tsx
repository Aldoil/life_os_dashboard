import { getTranslations } from "next-intl/server";
import { ModuleUnavailableWidget } from "@/components/dashboard/ModuleUnavailableWidget";
import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { WeatherWidget } from "@/features/weather/components/WeatherWidget";

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("dashboard");
  const tNav = await getTranslations("nav");
  const weather = await getWeatherSnapshot();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t("workspaceTitle")}</h1>
        <p className="text-sm text-foreground/55">
          {t("lastSync")}: {t("lastSyncNone")}
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <WeatherWidget locale={locale} result={weather} />
        <ModuleUnavailableWidget title={tNav("sport")} gate="G3" />
        <ModuleUnavailableWidget title={tNav("planner")} gate="G5" />
        <ModuleUnavailableWidget title={tNav("finance")} gate="G6" />
        <ModuleUnavailableWidget title={tNav("markets")} gate="G7" />
      </div>
    </div>
  );
}