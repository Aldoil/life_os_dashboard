import { getTranslations } from "next-intl/server";
import { AmbientShell } from "@/features/ambient/AmbientShell";
import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { weatherSummaryKey } from "@/features/weather/format-weather-summary";

export default async function AmbientPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tWeather = await getTranslations("weather");
  const result = await getWeatherSnapshot();

  const cityLabel =
    result.ok ? tWeather(`cities.${result.data.locationId}`) : tWeather("unavailable");
  const temperatureC = result.ok ? result.data.current.temperatureC : null;
  const aqi = result.ok ? result.data.airQuality.index : null;
  const code = result.ok ? result.data.current.weatherCode : null;
  const summaryKey = weatherSummaryKey(code);
  const weatherSummary = !result.ok
    ? tWeather("unavailable")
    : summaryKey === "unknownCondition"
      ? tWeather("unknownCondition")
      : tWeather(summaryKey as "codes.0");

  return (
    <AmbientShell
      locale={locale}
      cityLabel={cityLabel}
      temperatureC={temperatureC}
      aqi={aqi}
      weatherSummary={weatherSummary}
    />
  );
}