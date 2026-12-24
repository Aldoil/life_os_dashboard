import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { HABIT_CADENCES } from "./types";

const title = z.string().trim().min(1).max(120);
const target = z.number().int().min(1).max(7);

export const habitInputSchema = z
  .object({
    title,
    cadence: z.enum(HABIT_CADENCES),
    weeklyTarget: target.nullish().transform((v) => v ?? null),
  })
  .refine((v) => (v.cadence === "weekly") === (v.weeklyTarget != null), {
    message: "weekly habits need a target; daily habits have none",
  });
export type HabitInput = z.infer<typeof habitInputSchema>;

export const habitPatchSchema = z
  .object({
    title: title.optional(),
    cadence: z.enum(HABIT_CADENCES).optional(),
    weeklyTarget: target.nullable().optional(),
    archived: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" })
  .refine((v) => v.cadence === undefined || (v.cadence === "weekly") === (v.weeklyTarget != null), {
    message: "cadence and target must agree",
  })
  .refine((v) => v.cadence !== undefined || v.weeklyTarget === undefined, { message: "target needs a cadence" });
export type HabitPatch = z.infer<typeof habitPatchSchema>;

export const checkinSchema = z.object({
  date: z.string().refine(isValidIsoDate, "invalid date"),
  done: z.boolean(),
});
