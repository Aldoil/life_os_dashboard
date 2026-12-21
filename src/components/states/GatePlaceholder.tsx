import { getTranslations } from "next-intl/server";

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
    <div className="flex flex-col gap-2">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-foreground/60">{t("emptyState")}</p>
      <p className="text-xs text-foreground/40">
        {t("gateNotice")} ({gate})
      </p>
    </div>
  );
}
