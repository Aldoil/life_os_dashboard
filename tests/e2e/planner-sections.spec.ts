import { expect, test } from "@playwright/test";

test("planner has Today / To do / Calendar / Places tabs and keeps demo mode", async ({ page }) => {
  await page.goto("/pl/planner?demo=1");
  await page.waitForLoadState("networkidle");
  const nav = page.getByRole("navigation", { name: "Sekcje planera" });
  await expect(nav.getByRole("link", { name: /Dziś/ })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: /Do zrobienia/ }).click();
  await expect(page).toHaveURL(/\/pl\/planner\/todo\?demo=1/);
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

test("today view: agenda, top priorities, due tasks and sport summary; demo is read-only", async ({ page }) => {
  await page.goto("/pl/planner?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("TRYB DEMO")).toBeVisible();
  const agenda = page.locator("section").filter({ has: page.getByRole("heading", { name: "Agenda" }) });
  await expect(agenda.getByText("Demo: spotkanie z klientem")).toBeVisible();
  await expect(agenda.getByText("09:30–10:30")).toBeVisible();
  await expect(agenda.getByText("Demo: zakupy na weekend")).toBeVisible();
  const top = page.locator("section").filter({ has: page.getByRole("heading", { name: "Top 3 priorytety" }) });
  await expect(top.getByRole("listitem")).toHaveCount(3);
  await expect(top.getByRole("listitem").first()).toContainText("Wysoki");
  const tasks = page.locator("section").filter({ has: page.getByRole("heading", { name: "Na dziś i zaległe" }) });
  await expect(tasks.getByText("po terminie").first()).toBeVisible();
  await expect(tasks.getByText("Demo: bilety na koncert")).toHaveCount(0); // due later
  await expect(tasks.getByRole("checkbox").first()).toBeDisabled(); // demo is read-only
  await expect(page.getByText("Demo Half Marathon")).toBeVisible();
  await expect(page.getByText("zaplanowane treningi pojawią się po etapie G4")).toBeVisible();
});

test("calendar shows Sport workouts and races as read-only entries with a details link and a source filter", async ({ page }) => {
  await page.goto("/pl/planner/calendar?demo=1");
  await page.waitForLoadState("networkidle");
  const filter = page.getByRole("group", { name: "Źródła wpisów" });
  await expect(filter.getByRole("button", { name: /^Treningi/ })).toHaveAttribute("aria-pressed", "true");
  await expect(filter.getByRole("button", { name: /^Zawody/ })).toBeVisible();

  await page.getByRole("button", { name: "Poprzedni" }).click();
  const week = page.getByRole("region", { name: "Siatka tygodnia" });
  const link = week.locator('a[href*="view=activities"][href*="activity="]').first();
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", /demo=1/);

  await filter.getByRole("button", { name: /^Treningi/ }).click();
  await expect(filter.getByRole("button", { name: /^Treningi/ })).toHaveAttribute("aria-pressed", "false");
  await expect(week.locator('a[href*="view=activities"]')).toHaveCount(0);
});
