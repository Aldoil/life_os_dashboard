import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function SettingsPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("settings")} gate="G2+" />;
}
