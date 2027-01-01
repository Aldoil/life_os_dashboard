import { DEMO_LANGUAGE_ID, type StudyLanguage, type StudyNote, type Word } from "./types";

/** Synthetic demo content (invented; never persisted). */
export function buildDemoLanguages(): { languages: StudyLanguage[]; words: Word[]; notes: StudyNote[] } {
  const base = { languageId: DEMO_LANGUAGE_ID, seenCount: 0, knownCount: 0, lastSeenAt: null, createdAt: "2027-01-01T10:00:00Z" };
  const w = (n: number, term: string, translation: string, extra: Partial<Word> = {}): Word => ({ id: `demo-word-${n}`, box: 0, example: null, ...base, term, translation, ...extra });
  const words: Word[] = [
    w(1, "to borrow", "pożyczać (od kogoś)", { example: "Can I borrow your pen?" }),
    w(2, "to lend", "pożyczać (komuś)", { seenCount: 4, knownCount: 2, box: 1, lastSeenAt: "2026-12-28T10:00:00Z" }),
    w(3, "reliable", "niezawodny", { seenCount: 6, knownCount: 6, box: 4, lastSeenAt: "2026-12-20T10:00:00Z" }),
    w(4, "although", "chociaż", { seenCount: 3, knownCount: 3, box: 3, lastSeenAt: "2026-12-22T10:00:00Z" }),
    w(5, "to achieve", "osiągnąć"),
    w(6, "by the way", "à propos"),
    w(7, "Demo: achievement", "osiągnięcie", { seenCount: 1, knownCount: 0, box: 0, lastSeenAt: "2026-12-29T10:00:00Z" }),
    w(8, "to suggest", "sugerować"),
    w(9, "deadline", "termin (ostateczny)"),
    w(10, "to run out of", "skończyć się (coś)"),
    w(11, "whereas", "podczas gdy"),
    w(12, "to look forward to", "nie móc się doczekać"),
  ];
  const note = (n: number, section: StudyNote["section"], title: string, body: string): StudyNote => ({ id: `demo-note-${n}`, languageId: DEMO_LANGUAGE_ID, section, title, body, updatedAt: "2027-01-01T10:00:00Z" });
  const notes: StudyNote[] = [
    note(1, "grammar", "Present Perfect", "Budowa: have/has + III forma czasownika.\nUżycie: doświadczenia, skutki w teraźniejszości.\nPrzykład: I have seen this film."),
    note(2, "grammar", "Past Simple", "Budowa: czasownik w II formie (regularne: -ed).\nUżycie: zakończone czynności w przeszłości.\nPrzykład: I visited Rome in 2019."),
    note(3, "notes", "Fałszywi przyjaciele", "actual = rzeczywisty (nie: aktualny)\nevent = wydarzenie (nie: ewent)"),
  ];
  return { languages: [{ id: DEMO_LANGUAGE_ID, name: "Angielski (demo)", createdAt: "2027-01-01T10:00:00Z" }], words, notes };
}
