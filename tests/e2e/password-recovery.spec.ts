import { expect, test } from "@playwright/test";

test("forgot-password pages are public in Polish and English", async ({
  page,
}) => {
  await page.goto("/pl/forgot-password");
  await expect(
    page.getByRole("heading", { name: "Zresetuj hasło" }),
  ).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();

  await page.goto("/en/forgot-password");
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
});

test("login links to password recovery", async ({ page }) => {
  await page.goto("/pl/login");
  await page.getByRole("link", { name: "Nie pamiętam hasła" }).click();
  await expect(page).toHaveURL(/\/pl\/forgot-password$/);
});

test("invalid auth callback returns a safe localized error", async ({
  page,
}) => {
  const response = await page.goto(
    "/auth/confirm?type=recovery&next=/en/update-password",
  );
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/en\/login\?authError=invalidLink$/);
  await expect(
    page.getByText(/link is invalid or expired/i),
  ).toBeVisible();
});

test("update-password rejects requests without a recovery session", async ({
  page,
}) => {
  await page.goto("/pl/update-password");
  await expect(page).toHaveURL(/\/pl\/login\?authError=invalidLink$/);
  await expect(page.getByText(/Link jest nieprawidłowy lub wygasł/)).toBeVisible();
});

test("a direct Supabase code link is routed through the secure callback", async ({
  page,
}) => {
  await page.goto("/pl/update-password?code=invalid-test-code");
  await expect(page).toHaveURL(/\/pl\/login\?authError=invalidLink$/);
  await expect(page.getByText(/Link jest nieprawidłowy lub wygasł/)).toBeVisible();
});

test("login shows successful confirmation and password update notices", async ({
  page,
}) => {
  await page.goto("/pl/login?confirmed=1");
  await expect(
    page.getByText(/Adres e-mail został potwierdzony/),
  ).toBeVisible();

  await page.goto("/pl/login?passwordUpdated=1");
  await expect(page.getByText(/Hasło zostało zmienione/)).toBeVisible();
});
