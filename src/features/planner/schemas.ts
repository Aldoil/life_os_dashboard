import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { normalizePeople } from "./todos";
import { TODO_PRIORITIES, TODO_RECURRENCES, TODO_STATUSES } from "./types";

const isoTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid time");
const isoDate = z.string().refine(isValidIsoDate, "invalid date");

/** Empty / whitespace becomes null (cleared); absent stays absent in patches. */
const clean = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

const cleanPatch = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null));

const people = z
  .array(z.string().max(60))
  .max(30)
  .transform((names) => normalizePeople(names));

/** Create: every field optional, but an item needs a title, description or place. */
export const todoInputSchema = z
  .object({
    title: clean(160),
    description: clean(2000),
    people: people.default([]),
    category: clean(40),
    place: clean(160),
    dueDate: isoDate.nullish().transform((value) => value ?? null),
    dueTime: isoTime.nullish().transform((value) => value ?? null),
    priority: z.enum(TODO_PRIORITIES).default("normal"),
    goalId: z.string().uuid().nullish().transform((value) => value ?? null),
    recurrence: z.enum(TODO_RECURRENCES).default("none"),
    durationMin: z.number().int().min(5).max(1440).nullish().transform((value) => value ?? null),
  })
  .refine((v) => v.title || v.description || v.place, {
    message: "title, description or place required",
  })
  .refine((v) => v.dueTime == null || v.dueDate != null, {
    message: "time needs a date",
  })
  .refine((v) => v.recurrence === "none" || v.dueDate != null, { message: "recurrence needs a date" })
  .refine((v) => v.durationMin == null || v.dueTime != null, { message: "duration needs a time" });

export type TodoInput = z.infer<typeof todoInputSchema>;

/** Partial update: undefined = unchanged, null/empty = cleared. */
export const todoPatchSchema = z
  .object({
    title: cleanPatch(160),
    description: cleanPatch(2000),
    people: people.optional(),
    category: cleanPatch(40),
    place: cleanPatch(160),
    dueDate: isoDate.nullable().optional(),
    dueTime: isoTime.nullable().optional(),
    priority: z.enum(TODO_PRIORITIES).optional(),
    goalId: z.string().uuid().nullable().optional(),
    recurrence: z.enum(TODO_RECURRENCES).optional(),
    durationMin: z.number().int().min(5).max(1440).nullable().optional(),
    status: z.enum(TODO_STATUSES).optional(),
  })
  .refine((v) => Object.values(v).some((value) => value !== undefined), {
    message: "empty patch",
  });

export type TodoPatch = z.infer<typeof todoPatchSchema>;
