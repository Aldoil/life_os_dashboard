import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function MarketsPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("markets")} gate="G7" />;
}
