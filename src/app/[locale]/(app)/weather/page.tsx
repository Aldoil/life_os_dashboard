import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function WeatherPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("weather")} gate="G2" />;
}
