import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function OverviewPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("overview")} gate="G2–G8" />;
}
