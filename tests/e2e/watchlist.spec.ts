import { expect, test } from "@playwright/test";

test("watchlist demo: nav entry under Recipes, labeled demo, ratings visible and read-only", async ({ page }) => {
  await page.goto("/en/watchlist?demo=1");
  await expect(page.getByRole("status").filter({ hasText: /Demo mode/ })).toBeVisible();
  await expect(page.getByText("Demo: Komedia")).toBeVisible();
  await expect(page.getByLabel("Find a movie or series")).toHaveCount(0);
  const card = page.getByRole("listitem").filter({ hasText: "Demo: Komedia" });
  await expect(card.getByRole("button", { name: "Rate 8 out of 10" })).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByRole("button", { name: "Rate 8 out of 10" })).toBeDisabled();
  const links = await page.locator("nav a").allTextContents();
  expect(links.findIndex((l) => /Watchlist/.test(l))).toBe(links.findIndex((l) => /Recipes/.test(l)) + 1);
});

test("watchlist filters by status in Polish", async ({ page }) => {
  await page.goto("/pl/watchlist?demo=1");
  await page.getByRole("button", { name: /^Obejrzane/ }).click();
  await expect(page.getByText("Demo: Film o kosmosie")).toHaveCount(0);
  await expect(page.getByText("Demo: Dramat")).toBeVisible();
  await page.getByRole("button", { name: /^Oglądam/ }).click();
  await expect(page.getByText("Demo: Serial w trakcie")).toBeVisible();
  await expect(page.getByText("Demo: Dramat")).toHaveCount(0);
});
