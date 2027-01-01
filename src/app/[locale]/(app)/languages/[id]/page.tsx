import { getTranslations } from "next-intl/server";
import { buildDemoLanguages } from "@/features/languages/demo-data";
import { readWords } from "@/features/languages/read-languages";
import { resolveLanguage } from "@/features/languages/page-data";
import { LanguageFrame } from "@/features/languages/components/LanguageFrame";
import { PracticeBoard } from "@/features/languages/components/PracticeBoard";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: SearchParams }) {
  const { locale, id } = await params;
  const ctx = await resolveLanguage(id, (await searchParams).demo);
  const t = await getTranslations("languages");
  void t;
  return (
    <LanguageFrame ctx={ctx} locale={locale} section="practice">
      {async (language, demo) => {
        const words = demo ? buildDemoLanguages().words : await readWords(language.id);
        if (!words) return <p className="text-sm text-foreground/70">{t("loadError")}</p>;
        return <PracticeBoard words={words} languageId={language.id} editable={!demo} vocabHref={`/${locale}/languages/${id}/vocab${demo ? "?demo=1" : ""}`} />;
      }}
    </LanguageFrame>
  );
}
