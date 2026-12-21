import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // cacheComponents/partialPrefetching (create-next-app's default) require
  // every dynamic data access (cookies/auth) to be wrapped in <Suspense> or
  // explicitly opted out per-route. Every route in this app is behind
  // owner auth and reads cookies, so there is no meaningful static shell to
  // prerender yet — left off until a concrete page actually benefits from
  // partial prerendering. Revisit as an explicit ADR if that changes.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
