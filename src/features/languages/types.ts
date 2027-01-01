export const NOTE_SECTIONS = ["grammar", "notes"] as const;
export type NoteSection = (typeof NOTE_SECTIONS)[number];

export const MAX_BOX = 5;

export type StudyLanguage = { id: string; name: string; createdAt: string };

/** A word of the owner's word base. `box` 0 = new / not known ... 5 = well known. */
export type Word = {
  id: string;
  languageId: string;
  term: string;
  translation: string;
  example: string | null;
  box: number;
  seenCount: number;
  knownCount: number;
  /** ISO timestamp of the last time it was drawn and answered; null = never. */
  lastSeenAt: string | null;
  createdAt: string;
};

export type StudyNote = {
  id: string;
  languageId: string;
  section: NoteSection;
  title: string;
  body: string;
  updatedAt: string;
};

export type LanguageSummary = StudyLanguage & {
  wordCount: number;
  /** Share of words in box >= 3; null when there are no words (never 0 %). */
  masteredPercent: number | null;
  noteCount: number;
};

export const DEMO_LANGUAGE_ID = "demo-en";
