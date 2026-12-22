import { z } from "zod";

export const giosMeasurementSchema = z.object({
  "Kod stanowiska": z.string(),
  Data: z.string(),
  Wartość: z.number().nullable(),
});

export const giosDataResponseSchema = z.object({
  "Lista danych pomiarowych": z.array(giosMeasurementSchema),
});

export const giosAqIndexResponseSchema = z.object({
  AqIndex: z.object({
    "Data wykonania obliczeń indeksu": z.string().nullable(),
    "Wartość indeksu": z.number().int().nullable(),
    "Nazwa kategorii indeksu": z.string().nullable(),
    "Status indeksu ogólnego dla stacji pomiarowej": z.boolean(),
  }),
});

export type GiosMeasurement = z.infer<typeof giosMeasurementSchema>;
