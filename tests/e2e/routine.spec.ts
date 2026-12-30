import { expect, test } from "@playwright/test";

test("routine demo: labeled, week table shows schedule, read-only; Today shows the card", async ({ page }) => {
  await page.goto("/pl/planner/routine?demo=1");
  await expect(page.getByRole("status").filter({ hasText: /demo/i })).toBeVisible();
  await expect(page.getByRole("row", { name: /Demo: przegląd tygodnia/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Dodaj rutynę/ })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /Zrobione: Demo: poranne rozciąganie/ })).toBeDisabled();
  await expect(page.getByText("Demo: pielęgnacja skóry").first()).toBeVisible();
  await expect(page.getByText(/Krem na noc/).first()).toBeVisible();
  await page.goto("/pl/planner?demo=1");
  await expect(page.getByText("Rutyna na dziś")).toBeVisible();
  await expect(page.getByText("Demo: poranne rozciąganie").first()).toBeVisible();
});
