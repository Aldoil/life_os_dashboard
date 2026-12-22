import { z } from "zod";

export const geocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number().int(),
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        timezone: z.string(),
        country_code: z.string().length(2),
        country: z.string().optional(),
        admin1: z.string().optional(),
      }),
    )
    .optional(),
});
