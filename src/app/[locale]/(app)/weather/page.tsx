import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { WeatherDetail } from "@/features/weather/components/WeatherDetail";
import { WeatherLocationPicker } from "@/features/weather/components/WeatherLocationPicker";
import { getActiveWeatherLocation } from "@/features/weather/get-active-weather-location";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

export default async function WeatherPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const location = await getActiveWeatherLocation();
  const result = await getWeatherSnapshot(location);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <WeatherLocationPicker
        initialLocation={location}
        localPreview={isLocalPreviewMode()}
      />
      <WeatherDetail result={result} locale={locale} />
    </div>
  );
}
