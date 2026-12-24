import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { weekStartOf } from "@/features/sport/calculations";

/** Empty body deletes the note. `weekStart` must be a Monday. */
export const weeklyNoteSchema = z
  .object({
    weekStart: z.string().refine(isValidIsoDate, "invalid date"),
    body: z.string().trim().max(4000),
  })
  .refine((v) => weekStartOf(v.weekStart) === v.weekStart, { message: "weekStart must be a Monday" });
