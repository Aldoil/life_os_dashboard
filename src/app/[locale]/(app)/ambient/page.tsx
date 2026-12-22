import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function AmbientPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("ambient")} gate="G2" />;
}
