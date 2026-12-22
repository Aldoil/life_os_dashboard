import { describe, expect, it } from "vitest";
import {
  giosAqIndexResponseSchema,
  giosDataResponseSchema,
} from "@/lib/integrations/gios/schemas";

describe("GIOŚ response schemas", () => {
  it("parses measured PM values without coercing null to zero", () => {
    const parsed = giosDataResponseSchema.parse({
      "Lista danych pomiarowych": [
        {
          "Kod stanowiska": "WpPoznDabrow-PM2.5-1g",
          Data: "2026-12-22 14:00:00",
          Wartość: 18.2,
        },
        {
          "Kod stanowiska": "WpPoznDabrow-PM2.5-1g",
          Data: "2026-12-22 13:00:00",
          Wartość: null,
        },
      ],
    });

    expect(parsed["Lista danych pomiarowych"][0]?.Wartość).toBe(18.2);
    expect(parsed["Lista danych pomiarowych"][1]?.Wartość).toBeNull();
  });

  it("parses the official Polish air-quality index", () => {
    const parsed = giosAqIndexResponseSchema.parse({
      AqIndex: {
        "Data wykonania obliczeń indeksu": "2026-12-22 14:22:13",
        "Wartość indeksu": 1,
        "Nazwa kategorii indeksu": "Dobry",
        "Status indeksu ogólnego dla stacji pomiarowej": true,
      },
    });

    expect(parsed.AqIndex["Nazwa kategorii indeksu"]).toBe("Dobry");
  });
});
