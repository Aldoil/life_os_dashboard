import { getTranslations } from "next-intl/server";
import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { HourlyWeatherChart } from "@/features/weather/components/HourlyWeatherChart";
import { WeatherWidget } from "@/features/weather/components/WeatherWidget";
import { getActiveWeatherLocation } from "@/features/weather/get-active-weather-location";

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("dashboard");
  const tNav = await getTranslations("nav");
  const tWeather = await getTranslations("weather");
  const location = await getActiveWeatherLocation();
  const weather = await getWeatherSnapshot(location);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <header>
        <p className="text-sm text-foreground/45">{formatToday(locale)}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {t("workspaceTitle")}
        </h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <WeatherWidget locale={locale} result={weather} />
        <section className="rounded-3xl border border-white/5 bg-surface p-5">
          <h2 className="text-sm font-semibold">{tWeather("nextHours")}</h2>
          {weather.ok ? (
            <div className="mt-3 overflow-x-auto">
              <HourlyWeatherChart
                points={weather.data.hourly.slice(0, 12)}
                locale={locale}
              />
            </div>
          ) : (
            <p className="mt-4 text-sm text-foreground/50">
              {tWeather("unavailable")}
            </p>
          )}
        </section>
      </div>

      <section className="rounded-3xl border border-white/5 bg-surface/70 p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-foreground/40">
          {t("comingNext")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            [tNav("sport"), "🏃", "G3"],
            [tNav("planner"), "🗓️", "G5"],
            [tNav("finance"), "💳", "G6"],
            [tNav("markets"), "📈", "G7"],
          ].map(([label, emoji, gate]) => (
            <div
              key={label}
              className="flex items-center gap-2 rounded-full bg-surface-muted/70 px-3 py-2 text-xs text-foreground/55"
            >
              <span aria-hidden>{emoji}</span>
              <span>{label}</span>
              <span className="text-foreground/30">{gate}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function formatToday(locale: string): string {
  return new Date().toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}