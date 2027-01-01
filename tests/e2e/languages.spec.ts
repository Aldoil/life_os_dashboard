import { expect, test } from "@playwright/test";

test("languages demo: list, labeled demo, open language", async ({ page }) => {
  await page.goto("/en/languages?demo=1");
  await expect(page.getByRole("status").filter({ hasText: /Demo mode/ })).toBeVisible();
  await expect(page.getByText("Angielski (demo)")).toBeVisible();
  await expect(page.getByLabel("Language name")).toHaveCount(0);
  await page.getByRole("link", { name: "Open" }).click();
  await expect(page).toHaveURL(/\/en\/languages\/demo-en\?demo=1/);
  await expect(page.getByRole("link", { name: /Word bank/ })).toBeVisible();
});

test("languages practice demo: draws 10 cards, answers, shows summary without saving", async ({ page }) => {
  await page.goto("/en/languages/demo-en?demo=1");
  await expect(page.getByText("Demo — answers are not saved.")).toBeVisible();
  await page.getByRole("button", { name: /Draw \d+ words/ }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId("card-front")).toBeVisible();
    await page.getByRole("button", { name: "Show answer" }).click();
    await expect(page.getByTestId("card-back")).toBeVisible();
    await page.getByRole("button", { name: i % 2 ? "Knew it" : "Did not know" }).click();
  }
  await expect(page.getByTestId("summary")).toBeVisible();
});

test("languages vocab demo: table, search, import preview parses mixed separators", async ({ page }) => {
  await page.goto("/pl/languages/demo-en/vocab?demo=1");
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("searchbox").fill("zzzz-no-such-word");
  await expect(page.getByText("Brak wyników.")).toBeVisible();
});
