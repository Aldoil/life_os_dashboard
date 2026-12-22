import { defineConfig, devices } from "@playwright/test";

// Tests and the e2e `next start` server must agree on preview mode (workers do not
// inherit `webServer.env` automatically).
process.env.LIFE_OS_LOCAL_PREVIEW =
  process.env.LIFE_OS_LOCAL_PREVIEW ?? "true";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "node_modules/.bin/next start -p 3000",
    url: "http://127.0.0.1:3000/pl/login",
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      ...process.env,
      LIFE_OS_LOCAL_PREVIEW: process.env.LIFE_OS_LOCAL_PREVIEW ?? "true",
      LIFE_OS_E2E_PREVIEW: "true",
      NEXT_PUBLIC_SUPABASE_URL:
        process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
        "sb_publishable_playwright-key",
      SUPABASE_SECRET_KEY:
        process.env.SUPABASE_SECRET_KEY ?? "sb_secret_playwright-key",
      OWNER_USER_ID:
        process.env.OWNER_USER_ID ?? "ee216e1a-6068-4de9-8657-8145088de23e",
      CREDENTIALS_ENCRYPTION_KEY:
        process.env.CREDENTIALS_ENCRYPTION_KEY ?? "x".repeat(32),
    },
  },
});
