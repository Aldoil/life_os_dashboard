import { LanguageTabs } from "@/features/languages/components/LanguageTabs";

export default async function LanguageLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-5xl">
      <LanguageTabs languageId={id} />
      {children}
    </div>
  );
}
