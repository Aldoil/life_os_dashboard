import { getTranslations } from "next-intl/server";
import { GatePlaceholder } from "@/components/states/GatePlaceholder";

export default async function SportPage() {
  const t = await getTranslations("nav");
  return <GatePlaceholder title={t("sport")} gate="G3–G4" />;
}
