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

export const giosStationSchema = z.object({
  "Identyfikator stacji": z.number().int(),
  "Kod stacji": z.string(),
  "Nazwa stacji": z.string(),
  "WGS84 φ N": z.coerce.number(),
  "WGS84 λ E": z.coerce.number(),
});

export const giosStationListResponseSchema = z.object({
  "Lista stacji pomiarowych": z.array(giosStationSchema),
});

export const giosSensorSchema = z.object({
  "Identyfikator stanowiska": z.number().int(),
  "Identyfikator stacji": z.number().int(),
  "Wskaźnik - kod": z.string(),
});

export const giosSensorListResponseSchema = z.object({
  "Lista stanowisk pomiarowych dla podanej stacji": z.array(
    giosSensorSchema,
  ),
});

export type GiosMeasurement = z.infer<typeof giosMeasurementSchema>;
