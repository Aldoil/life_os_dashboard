import { getTranslations } from "next-intl/server";
import { AmbientShell } from "@/features/ambient/AmbientShell";
import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { weatherSummaryKey } from "@/features/weather/format-weather-summary";
import { getActiveWeatherLocation } from "@/features/weather/get-active-weather-location";

export default async function AmbientPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tWeather = await getTranslations("weather");
  const location = await getActiveWeatherLocation();
  const result = await getWeatherSnapshot(location);

  const cityLabel = result.ok
    ? result.data.locationLabel
    : tWeather("unavailable");
  const temperatureC = result.ok ? result.data.current.temperatureC : null;
  const aqi = result.ok ? result.data.airQuality.index : null;
  const code = result.ok ? result.data.current.weatherCode : null;
  const summaryKey = weatherSummaryKey(code);
  const weatherSummary = !result.ok
    ? tWeather("unavailable")
    : summaryKey === "unknownCondition"
      ? tWeather("unknownCondition")
      : tWeather(summaryKey);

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