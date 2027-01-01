import "server-only";

import { notFound } from "next/navigation";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";
import { buildDemoLanguages } from "./demo-data";
import { readLanguage } from "./read-languages";
import { DEMO_LANGUAGE_ID, type StudyLanguage } from "./types";

export type LanguagePageContext =
  | { state: "ok"; language: StudyLanguage; demo: boolean }
  | { state: "unavailable"; preview: boolean; demo: false };

/** Resolves the language of a `/languages/[id]/...` page (demo id only with ?demo=1; unknown id = 404). */
export async function resolveLanguage(id: string, demoParam: string | string[] | undefined): Promise<LanguagePageContext> {
  const demo = (Array.isArray(demoParam) ? demoParam[0] : demoParam) === "1";
  if (demo) {
    if (id !== DEMO_LANGUAGE_ID) notFound();
    return { state: "ok", language: buildDemoLanguages().languages[0]!, demo: true };
  }
  if (isLocalPreviewMode()) return { state: "unavailable", preview: true, demo: false };
  const language = await readLanguage(id);
  if (language === "error") return { state: "unavailable", preview: false, demo: false };
  if (!language) notFound();
  return { state: "ok", language, demo: false };
}
