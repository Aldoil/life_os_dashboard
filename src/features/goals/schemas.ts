import { z } from "zod";
import { isValidIsoDate } from "@/lib/dates";
import { GOAL_METRIC_KEYS, GOAL_PERIODS, GOAL_STATUSES } from "./types";

const isoDate = z.string().refine(isValidIsoDate, "invalid date");
const uuid = z.string().uuid();
const title = z.string().trim().min(1).max(160);
const unit = z
  .string()
  .trim()
  .max(20)
  .nullish()
  .transform((v) => (v ? v : null));
/** Base units (m, s, count); the UI converts from display units. */
const target = z.number().positive().max(1e9);
const progress = z.number().min(0).max(1e9);

/** `date` anchors the period (the server computes period start/end). */
export const goalInputSchema = z
  .object({
    title,
    period: z.enum(GOAL_PERIODS),
    date: isoDate,
    parentId: uuid.nullish().transform((v) => v ?? null),
    target: target.nullish().transform((v) => v ?? null),
    unit,
    metricKey: z.enum(GOAL_METRIC_KEYS).nullish().transform((v) => v ?? null),
    manualProgress: progress.nullish().transform((v) => v ?? null),
  })
  .refine((v) => v.metricKey == null || v.target != null, { message: "metric needs a target" });

export type GoalInput = z.infer<typeof goalInputSchema>;

export const goalPatchSchema = z
  .object({
    title: title.optional(),
    period: z.enum(GOAL_PERIODS).optional(),
    date: isoDate.optional(),
    parentId: uuid.nullable().optional(),
    target: target.nullable().optional(),
    unit: z.string().trim().max(20).nullable().optional().transform((v) => (v === undefined ? undefined : v || null)),
    metricKey: z.enum(GOAL_METRIC_KEYS).nullable().optional(),
    manualProgress: progress.nullable().optional(),
    status: z.enum(GOAL_STATUSES).optional(),
  })
  .refine((v) => (v.period === undefined) === (v.date === undefined), { message: "period and date go together" })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: "empty patch" });

export type GoalPatch = z.infer<typeof goalPatchSchema>;
