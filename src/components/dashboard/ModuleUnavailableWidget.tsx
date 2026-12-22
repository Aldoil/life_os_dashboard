import { getTranslations } from "next-intl/server";

export async function ModuleUnavailableWidget({
  title,
  gate,
}: {
  title: string;
  gate: string;
}) {
  const t = await getTranslations("dashboard");

  return (
    <section className="rounded-xl border border-dashed border-border/80 bg-surface/60 p-4">
      <h2 className="text-sm font-semibold text-foreground/80">{title}</h2>
      <p className="mt-2 text-sm text-foreground/50">{t("moduleUnavailable")}</p>
      <p className="mt-1 text-xs text-foreground/40">
        {t("gateLabel", { gate })}
      </p>
    </section>
  );
}