import { defineRouting } from "next-intl/routing";

/**
 * Canonical locale configuration. PL is the owner's default locale; EN is
 * fully supported per docs/01_PRODUCT.md. Root `/` always redirects to
 * `/[locale]`, per docs/02_ARCHITECTURE.md ("Root redirect to locale,
 * canonical /[locale]/... routes").
 */
export const routing = defineRouting({
  locales: ["pl", "en"],
  defaultLocale: "pl",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];
