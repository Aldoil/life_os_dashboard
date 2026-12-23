import { expect, test } from "@playwright/test";

test("planner has To do / Calendar / Places tabs and keeps demo mode", async ({ page }) => {
  await page.goto("/pl/planner?demo=1");
  await page.waitForLoadState("networkidle");
  const nav = page.getByRole("navigation", { name: "Sekcje planera" });
  await expect(nav.getByRole("link", { name: /Do zrobienia/ })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: /Kalendarz/ }).click();
  await expect(page).toHaveURL(/\/pl\/planner\/calendar\?demo=1/);
  await expect(page.getByText("TRYB DEMO")).toBeVisible();
  await nav.getByRole("link", { name: /Miejsca/ }).click();
  await expect(page).toHaveURL(/\/pl\/planner\/places\?demo=1/);
});

test("calendar shows dated to-dos in time slots and all-day, hides undated, switches to month", async ({ page }) => {
  await page.goto("/pl/planner/calendar?demo=1");
  await page.waitForLoadState("networkidle");
  const week = page.getByRole("region", { name: "Siatka tygodnia" });
  // Today has a timed (09:30) and an all-day demo item; the undated one never appears.
  await expect(week.getByText("Demo: spotkanie z klientem")).toBeVisible();
  await expect(week.getByText("09:30")).toBeVisible();
  await expect(week.getByText("Demo: zakupy na weekend")).toBeVisible();
  await expect(page.getByText("Demo: weekend w górach")).toHaveCount(0);

  await page.getByRole("button", { name: "Miesiąc" }).click();
  const month = page.getByRole("region", { name: "Siatka miesiąca" });
  await expect(month.getByText(/09:30 Demo: spotkanie z klientem/)).toBeVisible();
  await expect(page.getByText("Kalendarze zewnętrzne")).toBeVisible();

  await page.getByRole("button", { name: "Tydzień" }).click();
  await page.getByRole("button", { name: "Następny" }).click();
  await expect(page.getByRole("region", { name: "Siatka tygodnia" })).toBeVisible();
});

test("places: countries fill blue on the world map, restaurants show pins and filters work", async ({ page }) => {
  await page.goto("/pl/planner/places?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /Dodaj miejsce/ })).toHaveCount(0);

  const map = page.getByTestId("world-map");
  await expect(map.locator('path[data-iso="IT"]').first()).toHaveAttribute("data-state", "visited");
  await expect(map.locator('path[data-iso="JP"]').first()).toHaveAttribute("data-state", "want");
  await expect(map.locator('path[data-iso="DE"]').first()).toHaveAttribute("data-state", "none");

  // Filtering the list also updates the map: only visited countries stay filled.
  await page.getByLabel("Status", { exact: true }).selectOption("visited");
  await expect(map.locator('path[data-iso="JP"]').first()).toHaveAttribute("data-state", "none");
  await expect(map.locator('path[data-iso="IT"]').first()).toHaveAttribute("data-state", "visited");
  await page.getByRole("button", { name: "Wyczyść filtry" }).click();

  await page.getByRole("button", { name: /Restauracje/ }).click();
  await expect(page.getByTestId("places-map")).toBeVisible();
  await expect(page.locator('[data-testid="pin"]')).toHaveCount(4);
  await page.getByLabel("Typ kuchni").selectOption("japońska");
  await expect(page.getByText("Demo: bar z ramenem")).toBeVisible();
  await expect(page.getByText("Demo: pizzeria przy rynku")).toHaveCount(0);
  await expect(page.locator('[data-testid="pin"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Wyczyść filtry" }).click();
  await page.getByLabel("Styl (bar, kawiarnia…)").selectOption("kawiarnia");
  await expect(page.getByText("Demo: kawiarnia")).toBeVisible();
  await expect(page.locator('[data-testid="pin"]')).toHaveCount(1);
});

test("places and calendar work in English", async ({ page }) => {
  await page.goto("/en/planner/places?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /Restaurants/ })).toBeVisible();
  await page.goto("/en/planner/calendar?demo=1");
  await expect(page.getByRole("button", { name: "Month" })).toBeVisible();
});
