import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Separate from vitest.config.ts (unit tests): these tests need a real,
 * running local Supabase stack (`supabase start`) and real network calls —
 * no jsdom, no mocking. Run locally with `pnpm test:integration` after
 * `supabase start`, or via the `database` job in .github/workflows/ci.yml.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
