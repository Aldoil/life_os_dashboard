import { describe, expect, it } from "vitest";
import {
  addMoney,
  formatMoney,
  negateMoney,
  majorToMinorUnits,
  moneySchema,
} from "@/lib/money";

describe("money (integer minor units)", () => {
  it("adds two amounts in the same currency", () => {
    const result = addMoney(
      { minorUnits: 1050, currency: "PLN" },
      { minorUnits: 250, currency: "PLN" },
    );
    expect(result).toEqual({ minorUnits: 1300, currency: "PLN" });
  });

  it("refuses to add different currencies without explicit FX conversion", () => {
    expect(() =>
      addMoney(
        { minorUnits: 100, currency: "PLN" },
        { minorUnits: 100, currency: "EUR" },
      ),
    ).toThrow(/different currencies/);
  });

  it("negates an amount (refund / transfer-out modelling)", () => {
    expect(negateMoney({ minorUnits: 500, currency: "PLN" })).toEqual({
      minorUnits: -500,
      currency: "PLN",
    });
  });

  it("converts major units to minor units without floating point drift", () => {
    expect(majorToMinorUnits(19.9)).toBe(1990);
    expect(majorToMinorUnits(0.1 + 0.2)).toBe(30);
    expect(majorToMinorUnits(1234.56)).toBe(123456);
  });

  it("displays PLN in Polish notation with a comma and two grosz digits", () => {
    const formatted = formatMoney(
      { minorUnits: 123456, currency: "PLN" },
      "pl-PL",
    );

    // Some ICU builds do not group four-digit numbers in the Polish locale.
    expect(formatted).toMatch(/^1(?:[\s\u00a0\u202f])?234,56[\s\u00a0\u202f]zł$/u);
  });

  it("rejects a malformed currency code via the schema", () => {
    const result = moneySchema.safeParse({ minorUnits: 100, currency: "pln" });
    expect(result.success).toBe(false);
  });
});
