import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/ui/glass";
import { buildDemoLanguages } from "@/features/languages/demo-data";
import { readLanguageSummaries } from "@/features/languages/read-languages";
import { LanguagesBoard } from "@/features/languages/components/LanguagesBoard";
import { masteredPercent } from "@/features/languages/srs";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import type { LanguageSummary } from "@/features/languages/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LanguagesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const { locale } = await params;
  const query = await searchParams;
  const demo = (Array.isArray(query.demo) ? query.demo[0] : query.demo) === "1";
  const t = await getTranslations("languages");
  const tc = await getTranslations("common");
  const base = `/${locale}/languages`;

  const live = !demo && !isLocalPreviewMode() ? await readLanguageSummaries() : null;
  const unavailable = !demo && live === null;
  let items: LanguageSummary[] = live ?? [];
  if (demo) {
    const d = buildDemoLanguages();
    items = d.languages.map((l) => ({
      ...l,
      wordCount: d.words.filter((w) => w.languageId === l.id).length,
      masteredPercent: masteredPercent(d.words.filter((w) => w.languageId === l.id)),
      noteCount: d.notes.filter((n) => n.languageId === l.id).length,
    }));
  }

  return (
    <div className="mx-auto max-w-4xl">
      {demo ? (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">
          <span>{t("demoBanner")}</span>
          <a href={base} className="rounded-full border border-warning/50 px-3 py-1 text-xs hover:bg-warning/10">{t("exitDemo")}</a>
        </div>
      ) : null}
      <PageHero
        eyebrow={t("eyebrow")}
        headline={unavailable ? t("title") : t("headline", { count: items.length })}
        accent={unavailable ? undefined : t("headlineAccent")}
        sub={`${tc("source")}: ${demo ? t("sourceDemo") : t("sourceLocal")}`}
      />
      {unavailable ? (
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 text-sm text-foreground/70">
          <p>{isLocalPreviewMode() ? t("previewUnavailable") : t("loadError")}</p>
          <a href={`${base}?demo=1`} className="mt-4 inline-block rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-slate-900 hover:bg-white">{t("openDemo")}</a>
        </div>
      ) : (
        <LanguagesBoard languages={items} editable={!demo} demo={demo} />
      )}
    </div>
  );
}
