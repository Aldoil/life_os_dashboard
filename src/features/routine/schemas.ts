import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { normalizeWeekdays } from "./routine";

const title = z.string().trim().min(1).max(120);
const weekdays = z
  .array(z.number().int().min(1).max(7))
  .min(1)
  .max(7)
  .transform(normalizeWeekdays);
const notes = z.string().trim().max(4000);
const startTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const routineInputSchema = z.object({
  title,
  weekdays,
  startTime: startTime.nullish().transform((v) => v ?? null),
  notes: notes.nullish().transform((v) => v || null),
});
export type RoutineInput = z.infer<typeof routineInputSchema>;

export const routinePatchSchema = z
  .object({
    title: title.optional(),
    weekdays: weekdays.optional(),
    startTime: startTime.nullable().optional(),
    notes: notes.nullable().optional().transform((v) => (v === undefined ? undefined : v || null)),
    archived: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" });
export type RoutinePatch = z.infer<typeof routinePatchSchema>;

export const routineCheckinSchema = z.object({
  date: z.string().refine(isValidIsoDate, "invalid date"),
  done: z.boolean(),
});
