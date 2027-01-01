import { getTranslations } from "next-intl/server";
import { buildDemoLanguages } from "@/features/languages/demo-data";
import { readNotes } from "@/features/languages/read-languages";
import { resolveLanguage } from "@/features/languages/page-data";
import { LanguageFrame } from "@/features/languages/components/LanguageFrame";
import { NotesBoard } from "@/features/languages/components/NotesBoard";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: SearchParams }) {
  const { locale, id } = await params;
  const ctx = await resolveLanguage(id, (await searchParams).demo);
  const t = await getTranslations("languages");
  void t;
  return (
    <LanguageFrame ctx={ctx} locale={locale} section="grammar">
      {async (language, demo) => {
        const notes = demo ? buildDemoLanguages().notes.filter((n) => n.section === "grammar") : await readNotes(language.id, "grammar");
        if (!notes) return <p className="text-sm text-foreground/70">{t("loadError")}</p>;
        return <NotesBoard notes={notes} section="grammar" languageId={language.id} editable={!demo} />;
      }}
    </LanguageFrame>
  );
}
