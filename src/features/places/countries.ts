import { ATLAS_NAME_TO_ISO, ISO_COUNTRY_CODES } from "./country-data";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ł/gi, "l")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** All selectable countries/territories, sorted by their name in `locale`. */
export function countryOptions(locale: string): { code: string; name: string }[] {
  const collator = new Intl.Collator(locale);
  return ISO_COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale) })).sort((a, b) =>
    collator.compare(a.name, b.name),
  );
}

/** Resolves typed text (localized name, English name or ISO code) to an alpha-2 code, else null. */
export function findCountryCode(input: string, locale: string): string | null {
  const key = fold(input);
  if (!key) return null;
  for (const code of ISO_COUNTRY_CODES) {
    if (fold(code) === key || fold(countryName(code, locale)) === key || fold(countryName(code, "en")) === key)
      return code;
  }
  return null;
}

export const isIsoCountry = (code: string) => ISO_COUNTRY_CODES.includes(code);

/** ISO code for an outline of the bundled world atlas (null when unknown). */
export const atlasIso = (atlasName: string): string | null => ATLAS_NAME_TO_ISO[atlasName] ?? null;
