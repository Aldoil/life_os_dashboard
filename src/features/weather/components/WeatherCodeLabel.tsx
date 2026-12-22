import { getTranslations } from "next-intl/server";
import { isKnownWeatherCode } from "../weather-codes";

export async function WeatherCodeLabel({ code }: { code: number | null }) {
  const t = await getTranslations("weather");
  if (code == null || !isKnownWeatherCode(code)) {
    return <span>{t("unknownCondition")}</span>;
  }
  return (
    <span>{t(`codes.${code}` as "codes.0")}</span>
  );
}