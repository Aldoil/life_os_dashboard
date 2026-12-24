import { expect, test } from "@playwright/test";

test("planner without demo explains that the local preview has no list", async ({ page }) => {
  await page.goto("/pl/planner/todo");
  await expect(page.getByRole("heading", { name: "Rzeczy do zrobienia" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Otwórz demo" })).toBeVisible();
});

test("demo list shows items, filters by status, category and person, and is read-only", async ({ page }) => {
  await page.goto("/pl/planner/todo?demo=1");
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

  await page.getByLabel("Miejsce", { exact: true }).selectOption("Zakopane");
  await expect(page.getByText("Demo: weekend w górach")).toBeVisible();
  await expect(page.getByText("Demo: bilety na koncert")).toHaveCount(0);
  await page.getByRole("button", { name: "Wyczyść filtry" }).click();
  await expect(page.getByText("Demo: bilety na koncert")).toBeVisible();
});

test("date filter: quick presets and a from/to range hide undated items", async ({ page }) => {
  await page.goto("/pl/planner/todo?demo=1");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Wszystkie/ }).click();

  // Demo dates are relative to today: overdue (-3, -2), +2 and +6 days, two undated, plus two today.
  await page.getByRole("button", { name: "Dziś" }).click();
  await expect(page.getByText("Rzeczy bez daty są ukryte")).toBeVisible();
  // Only today's items remain (timed and all-day demo items for the calendar).
  await expect(page.getByText("Demo: spotkanie z klientem")).toBeVisible();
  await expect(page.getByText("Demo: bilety na koncert")).toHaveCount(0);

  await page.getByRole("button", { name: "Dziś" }).click(); // toggles off
  await page.getByRole("button", { name: "Ten miesiąc" }).click();
  await expect(page.getByRole("button", { name: "Ten miesiąc" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ten miesiąc" }).click(); // toggles off
  await expect(page.getByText("Demo: weekend w górach")).toBeVisible();

  const from = await page.getByLabel("Od", { exact: true }).evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  await page.getByLabel("Od", { exact: true }).fill(from);
  await expect(page.getByText("Demo: weekend w górach")).toHaveCount(0);
  await expect(page.getByText("Demo: przegląd roweru")).toHaveCount(0);
  await expect(page.getByText("Demo: kolacja ze znajomymi")).toBeVisible();

  await page.getByRole("button", { name: "Wyczyść filtry" }).click();
  await expect(page.getByText("Demo: weekend w górach")).toBeVisible();
});

test("planner renders in English", async ({ page }) => {
  await page.goto("/en/planner/todo?demo=1");
  await expect(page.getByRole("button", { name: /^To do/ })).toBeVisible();
});

test("priority and in-progress status: badges, status tab, priority filter and sorting", async ({ page }) => {
  await page.goto("/pl/planner/todo?demo=1");
  await page.waitForLoadState("networkidle");
  // The overdue demo item is high priority and in progress.
  await expect(page.getByRole("button", { name: /^W trakcie 1/ })).toBeVisible();
  await page.getByRole("button", { name: /^W trakcie/ }).click();
  await expect(page.getByText("Demo: przegląd roweru")).toBeVisible();
  await expect(page.getByText("Demo: bilety na koncert")).toHaveCount(0);

  await page.getByRole("button", { name: /^Do zrobienia/ }).click();
  await page.getByLabel("Priorytet", { exact: true }).selectOption("high");
  await expect(page.getByText("Demo: bilety na koncert")).toHaveCount(0);
  await expect(page.getByText("Demo: przegląd roweru")).toBeVisible();
  await page.getByRole("button", { name: "Wyczyść filtry" }).click();

  await page.getByLabel("Sortowanie").selectOption("priority");
  const first = page.getByRole("listitem").first();
  await expect(first).toContainText("Wysoki");
});
