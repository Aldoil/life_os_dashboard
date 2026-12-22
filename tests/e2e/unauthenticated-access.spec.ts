import { test, expect } from "@playwright/test";

const localPreview = process.env.LIFE_OS_LOCAL_PREVIEW === "true";

/**
 * G1 smoke coverage that does not require a live Supabase connection: the
 * edge-layer auth gate in src/proxy.ts must redirect any unauthenticated
 * request to /login regardless of whether Supabase itself is reachable
 * (supabase-js returns a null user on network failure rather than
 * throwing), and the bilingual login page must render for both locales.
 * Authenticated flows (password + TOTP MFA, protected module pages) need a
 * running local Supabase instance and are not covered here yet — see
 * docs/IMPLEMENTATION_STATUS.md for the current gap.
 */

test("root redirects an unauthenticated visitor straight to the default-locale login page", async ({
  page,
}) => {
  if (localPreview) test.skip();
  const response = await page.goto("/");
  expect(response?.status()).toBe(200); // after following the redirect
  await expect(page).toHaveURL(/\/pl\/login$/);
  await expect(page.getByRole("heading", { name: "Zaloguj się do LIFE OS" })).toBeVisible();
});

test("a protected route redirects to login instead of rendering", async ({ page }) => {
  if (localPreview) test.skip();
  await page.goto("/pl");
  await expect(page).toHaveURL(/\/pl\/login$/);
});

test("the login page renders in Polish", async ({ page }) => {
  await page.goto("/pl/login");
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Hasło")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
});

test("the login page renders in English", async ({ page }) => {
  await page.goto("/en/login");
  await expect(page.getByRole("heading", { name: "Sign in to LIFE OS" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("invalid credentials show a translated error instead of a crash", async ({ page }) => {
  await page.goto("/pl/login");
  await page.getByLabel("E-mail").fill("nieznany@example.test");
  await page.getByLabel("Hasło").fill("whatever-wrong-password");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(
    page.getByText("Nieprawidłowy e-mail lub hasło."),
  ).toBeVisible({ timeout: 10_000 });
});

test("unauthenticated API health check responds without requiring a session", async ({
  request,
}) => {
  const response = await request.get("/api/v1/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
