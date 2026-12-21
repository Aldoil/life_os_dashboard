import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function PlannerPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("planner")} gate="G5" />;
}
