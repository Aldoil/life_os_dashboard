import { getWeatherSnapshot } from "@/features/weather/get-weather-snapshot";
import { WeatherDetail } from "@/features/weather/components/WeatherDetail";

export default async function WeatherPage() {
  const result = await getWeatherSnapshot();
  return <WeatherDetail result={result} />;
}