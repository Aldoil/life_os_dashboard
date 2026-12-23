import { expect, test } from "@playwright/test";

test("recipes without demo explains that the local preview has no cookbook", async ({ page }) => {
  await page.goto("/pl/recipes");
  await expect(page.getByRole("heading", { name: "Przepisy" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Otwórz demo" })).toBeVisible();
});

test("demo cookbook filters by meal type, tag, time and builds a shopping list; read-only", async ({ page }) => {
  await page.goto("/pl/recipes?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("TRYB DEMO")).toBeVisible();
  await expect(page.getByRole("button", { name: /Dodaj przepis/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edytuj" })).toHaveCount(0);
  await expect(page.getByText("Demo: owsianka z owocami")).toBeVisible();
  await expect(page.getByText("Demo: makaron z pesto")).toBeVisible();

  await page.getByRole("button", { name: /Deser/ }).click();
  await expect(page.getByText("Demo: sernik bez pieczenia")).toBeVisible();
  await expect(page.getByText("Demo: makaron z pesto")).toHaveCount(0);
  await page.getByRole("button", { name: /^Wszystkie/ }).click();

  await page.getByLabel("Tag", { exact: true }).selectOption("szybkie");
  await expect(page.getByText("Demo: owsianka z owocami")).toBeVisible();
  await expect(page.getByText("Demo: krem z dyni")).toHaveCount(0);
  await page.getByLabel("Tag", { exact: true }).selectOption("");

  await page.getByRole("button", { name: /≤ 15 min/ }).click();
  await expect(page.getByText("Demo: owsianka z owocami")).toBeVisible();
  await expect(page.getByText("Demo: makaron z pesto")).toHaveCount(0);
  await page.getByRole("button", { name: /≤ 15 min/ }).click();

  await page.getByRole("button", { name: /Lista zakupów/ }).click();
  await expect(page.getByText("makaron 200 g")).toBeVisible();
  await expect(page.getByText("dynia 1 kg")).toBeVisible();
});

test("recipes page works in English", async ({ page }) => {
  await page.goto("/en/recipes?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /Dessert/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Shopping list/ })).toBeVisible();
});
