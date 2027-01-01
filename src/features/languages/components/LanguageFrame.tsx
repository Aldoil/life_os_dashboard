import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import type { LanguagePageContext } from "../page-data";

/** Shared chrome of the per-language pages: demo banner, hero, unavailable state. */
export async function LanguageFrame({ ctx, locale, section, sub, children }: {
  ctx: LanguagePageContext;
  locale: string;
  section: "practice" | "vocab" | "grammar" | "notes";
  sub?: string;
  children: (language: { id: string; name: string }, demo: boolean) => React.ReactNode;
}) {
  const t = await getTranslations("languages");
  const tc = await getTranslations("common");
  if (ctx.state === "unavailable") {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
        <p>{ctx.preview ? t("previewUnavailable") : t("loadError")}</p>
        <a href={`/${locale}/languages?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{t("openDemo")}</a>
      </div>
    );
  }
  return (
    <>
      {ctx.demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{t("demoBanner")}</span>
          <a href={`/${locale}/languages`} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{t("exitDemo")}</a>
        </div>
      ) : null}
      <PageHero
        eyebrow={t("eyebrow")}
        headline={ctx.language.name}
        accent={t(`sections.${section}`)}
        sub={`${tc("source")}: ${ctx.demo ? t("sourceDemo") : t("sourceLocal")}${sub ? ` · ${sub}` : ""}`}
      />
      {children(ctx.language, ctx.demo)}
    </>
  );
}
