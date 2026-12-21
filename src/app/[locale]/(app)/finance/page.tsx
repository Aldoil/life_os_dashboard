import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function FinancePage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("finance")} gate="G6" />;
}
