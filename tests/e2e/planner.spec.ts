import { expect, test } from "@playwright/test";

test("planner without demo explains that the local preview has no list", async ({ page }) => {
  await page.goto("/pl/planner");
  await expect(page.getByRole("heading", { name: "Rzeczy do zrobienia" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Otwórz demo" })).toBeVisible();
});

test("demo list shows items, filters by status, category and person, and is read-only", async ({ page }) => {
  await page.goto("/pl/planner?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("TRYB DEMO")).toBeVisible();
  await expect(page.getByRole("button", { name: /Dodaj rzecz/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edytuj" })).toHaveCount(0);

  // Open items by default; the done one is hidden.
  await expect(page.getByText("Demo: bilety na koncert")).toBeVisible();
  await expect(page.getByText("Demo: zamówić prezent")).toHaveCount(0);
  await expect(page.getByText("po terminie")).toBeVisible();

  await page.getByRole("button", { name: /^Zrobione/ }).click();
  await expect(page.getByText("Demo: zamówić prezent")).toBeVisible();
  await expect(page.getByText("Demo: bilety na koncert")).toHaveCount(0);

  await page.getByRole("button", { name: /^Wszystkie/ }).click();
  await page.getByLabel("Z kim").selectOption("Marek");
  await expect(page.getByText("Demo: kolacja ze znajomymi")).toBeVisible();
  await expect(page.getByText("Demo: bilety na koncert")).toHaveCount(0);
  await page.getByLabel("Kategoria").selectOption("Spotkania");
  await expect(page.getByText("Demo: kolacja ze znajomymi")).toBeVisible();
  await expect(page.getByText("Demo: zamówić prezent")).toHaveCount(0);
  await page.getByRole("button", { name: "Wyczyść filtry" }).click();
  await expect(page.getByText("Demo: bilety na koncert")).toBeVisible();
});

test("planner renders in English", async ({ page }) => {
  await page.goto("/en/planner?demo=1");
  await expect(page.getByRole("button", { name: /^To do/ })).toBeVisible();
});
