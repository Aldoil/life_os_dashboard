import "server-only";

import { createClient } from "@/lib/supabase/server";
import { masteredPercent } from "./srs";
import { NOTE_SECTIONS, type LanguageSummary, type NoteSection, type StudyLanguage, type StudyNote, type Word } from "./types";

type Row = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" ? v : 0);

export const mapLanguageRow = (row: Row): StudyLanguage => ({ id: String(row.id), name: String(row.name ?? ""), createdAt: String(row.created_at) });

export function mapWordRow(row: Row): Word {
  return {
    id: String(row.id),
    languageId: String(row.language_id),
    term: String(row.term ?? ""),
    translation: String(row.translation ?? ""),
    example: typeof row.example === "string" && row.example ? row.example : null,
    box: Math.min(5, Math.max(0, num(row.box))),
    seenCount: num(row.seen_count),
    knownCount: num(row.known_count),
    lastSeenAt: typeof row.last_seen_at === "string" ? row.last_seen_at : null,
    createdAt: String(row.created_at),
  };
}

export function mapNoteRow(row: Row): StudyNote {
  return {
    id: String(row.id),
    languageId: String(row.language_id),
    section: NOTE_SECTIONS.includes(row.section as NoteSection) ? (row.section as NoteSection) : "notes",
    title: String(row.title ?? ""),
    body: String(row.body ?? ""),
    updatedAt: String(row.updated_at),
  };
}

/** All of the owner's languages with word/note counts; null on failure (never a fake empty list). */
export async function readLanguageSummaries(): Promise<LanguageSummary[] | null> {
  const supabase = await createClient();
  const [languages, words, notes] = await Promise.all([
    supabase.from("study_languages").select("*").order("created_at", { ascending: true }).limit(100),
    supabase.from("study_words").select("language_id, box, seen_count").limit(50000),
    supabase.from("study_notes").select("language_id").limit(5000),
  ]);
  if (languages.error || words.error || notes.error) return null;
  return (languages.data as Row[]).map((row) => {
    const language = mapLanguageRow(row);
    const own = (words.data as Row[]).filter((w) => w.language_id === language.id).map((w) => ({ box: num(w.box), seenCount: num(w.seen_count) }));
    return {
      ...language,
      wordCount: own.length,
      masteredPercent: masteredPercent(own),
      noteCount: (notes.data as Row[]).filter((n) => n.language_id === language.id).length,
    };
  });
}

export async function readLanguage(id: string): Promise<StudyLanguage | null | "error"> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("study_languages").select("*").eq("id", id).maybeSingle();
  if (error) return "error";
  return data ? mapLanguageRow(data as Row) : null;
}

export async function readWords(languageId: string): Promise<Word[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_words")
    .select("*")
    .eq("language_id", languageId)
    .order("created_at", { ascending: false })
    .limit(10000);
  if (error || !data) return null;
  return (data as Row[]).map(mapWordRow);
}

export async function readNotes(languageId: string, section: NoteSection): Promise<StudyNote[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_notes")
    .select("*")
    .eq("language_id", languageId)
    .eq("section", section)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error || !data) return null;
  return (data as Row[]).map(mapNoteRow);
}
