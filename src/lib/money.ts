import { z } from "zod";

/**
 * Money is always represented as integer minor units (grosz/cents) + an
 * ISO 4217 currency code — never a floating point major-unit amount — per
 * AGENTS.md's money-precision requirement. `docs/modules/finance.md` /
 * `docs/modules/markets.md` store and compute in this shape; only
 * presentation formats to major units.
 */

export const currencyCodeSchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, "Expected an uppercase ISO 4217 code");

export const moneySchema = z.object({
  minorUnits: z.number().int(),
  currency: currencyCodeSchema,
});

export type Money = z.infer<typeof moneySchema>;

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new Error(
      `Cannot add different currencies without an explicit FX conversion: ${a.currency} vs ${b.currency}`,
    );
  }
  return { minorUnits: a.minorUnits + b.minorUnits, currency: a.currency };
}

export function negateMoney(a: Money): Money {
  return { minorUnits: -a.minorUnits, currency: a.currency };
}

/** Format for display only. Assumes 2 minor-unit decimal places (true for PLN/EUR/USD/GBP). */
export function formatMoney(
  money: Money,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currency,
    ...options,
  }).format(money.minorUnits / 100);
}

export function majorToMinorUnits(amount: number): number {
  // Round-trip through a string to avoid binary floating point artifacts
  // (e.g. 19.9 * 100 === 1989.9999999999998 in plain JS arithmetic).
  return Math.round(Number(amount.toFixed(2)) * 100);
}
