import { z } from "zod";
import { REMINDER_STATUSES } from "./types";

const title = z.string().trim().min(1).max(160);
/** UTC instant; the UI converts the owner's wall-clock input first. */
const instant = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "invalid instant")
  .transform((v) => new Date(v).toISOString());

export const reminderInputSchema = z.object({ title, remindAt: instant });
export type ReminderInput = z.infer<typeof reminderInputSchema>;

export const reminderPatchSchema = z
  .object({
    title: title.optional(),
    remindAt: instant.optional(),
    status: z.enum(REMINDER_STATUSES).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" });
export type ReminderPatch = z.infer<typeof reminderPatchSchema>;
