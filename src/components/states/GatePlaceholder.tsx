import { getTranslations } from "next-intl/server";
import { GlassCard, PageHero } from "@/components/ui/glass";

/**
 * Standard placeholder for a route whose module gate hasn't been built yet.
 * Every P0 route from docs/01_PRODUCT.md exists and is reachable (so nav,
 * i18n and auth can be smoke-tested end to end in G1) without pretending any
 * module has real data — see AGENTS.md: "Unknown != zero", "no fake live
 * data".
 */
export async function GatePlaceholder({
  title,
  gate,
}: {
  title: string;
  gate: string;
}) {
  const t = await getTranslations("placeholder");

  return (
    <div className="mx-auto max-w-4xl">
      <PageHero headline={title} />
      <GlassCard title={gate}>
        <p className="text-sm text-foreground/70">{t("emptyState")}</p>
        <p className="mt-2 text-xs text-foreground/45">{t("gateNotice")}</p>
      </GlassCard>
    </div>
  );
}
