import { z } from "zod";
import { MAX_IMPORT_ROWS } from "./import-parse";
import { NOTE_SECTIONS } from "./types";

const optional = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const optionalPatch = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === undefined ? undefined : v || null));

export const languageInputSchema = z.object({ name: z.string().trim().min(1).max(60) });
export const languagePatchSchema = languageInputSchema;

export const wordInputSchema = z.object({
  term: z.string().trim().min(1).max(200),
  translation: z.string().trim().min(1).max(300),
  example: optional(500),
});
export type WordInput = z.infer<typeof wordInputSchema>;

export const wordPatchSchema = z
  .object({
    term: z.string().trim().min(1).max(200).optional(),
    translation: z.string().trim().min(1).max(300).optional(),
    example: optionalPatch(500),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" });

export const wordImportSchema = z.object({ items: z.array(wordInputSchema).min(1).max(MAX_IMPORT_ROWS) });
export const answerSchema = z.object({ known: z.boolean() });

export const noteInputSchema = z.object({
  section: z.enum(NOTE_SECTIONS),
  title: z.string().trim().min(1).max(160),
  body: z.string().max(20000).default(""),
});
export const notePatchSchema = z
  .object({ title: z.string().trim().min(1).max(160).optional(), body: z.string().max(20000).optional() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" });
