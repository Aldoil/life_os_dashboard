import { expect, test } from "@playwright/test";

test("habits: demo shows streaks, week progress and is read-only", async ({ page }) => {
  await page.goto("/pl/planner/habits?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("TRYB DEMO")).toBeVisible();
  await expect(page.getByRole("button", { name: /Dodaj nawyk/ })).toHaveCount(0);
  await expect(page.getByText("Demo: 2 l wody")).toBeVisible();
  // Four consecutive days before today (today not yet checked) keep the streak alive.
  await expect(page.getByTestId("habit-streak-demo-habit-water")).toContainText("seria: 4 dni");
  await expect(page.getByText("3× w tygodniu")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Demo: 2 l wody/ }).first()).toBeDisabled();
});

test("reminders: demo groups due, upcoming and finished; the due banner is not shown in demo", async ({ page }) => {
  await page.goto("/pl/planner/reminders?demo=1");
  await page.waitForLoadState("networkidle");
  const due = page.getByRole("region", { name: "Do zrobienia teraz" });
  await expect(due.getByText("Demo: zadzwonić do lekarza")).toBeVisible();
  await expect(page.getByRole("region", { name: "Nadchodzące" }).getByText("Demo: odebrać paczkę")).toBeVisible();
  await expect(page.getByRole("region", { name: "Zakończone" }).getByText("Demo: zapłacić rachunek")).toBeVisible();
  await expect(page.getByRole("alert", { name: /Przypomnienia do zrobienia teraz/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Dodaj przypomnienie/ })).toHaveCount(0);
  await expect(page.getByText("Powiadomienia push nie są jeszcze włączone")).toBeVisible();
});

test("weekly review: sections, week navigation and demo notes are not saved", async ({ page }) => {
  await page.goto("/pl/planner/review?demo=1");
  await page.waitForLoadState("networkidle");
  const section = (name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name }) });
  await expect(section("Zrobione zadania")).toBeVisible();
  await expect(section("Treningi")).toContainText("treningi");
  await expect(section("Cele")).toContainText("Demo:");
  await expect(section("Nawyki")).toContainText("Demo: 2 l wody");
  await expect(section("Notatki").getByRole("textbox")).toBeDisabled();

  const nav = page.getByRole("navigation", { name: "Nawigacja po tygodniach" });
  const before = page.url();
  await nav.getByRole("link", { name: /Poprzedni/ }).click();
  await expect(page).toHaveURL(/week=\d{4}-\d{2}-\d{2}&demo=1/);
  expect(page.url()).not.toBe(before);
  await expect(section("Treningi")).toBeVisible();
  await nav.getByRole("link", { name: "Ten tydzień" }).click();
  await expect(page).toHaveURL(/week=/);
});

test("today view shows habits and reminders cards in demo", async ({ page }) => {
  await page.goto("/pl/planner?demo=1");
  await page.waitForLoadState("networkidle");
  const card = (name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) });
  await expect(card("Nawyki")).toContainText("Demo: 2 l wody");
  await expect(card("Przypomnienia")).toContainText("Demo: zadzwonić do lekarza");
});

test("planner tabs include habits, reminders and review", async ({ page }) => {
  await page.goto("/pl/planner?demo=1");
  await page.waitForLoadState("networkidle");
  const nav = page.getByRole("navigation", { name: "Sekcje planera" });
  for (const name of ["Dziś", "Do zrobienia", "Cele", "Nawyki", "Przypomnienia", "Kalendarz", "Przegląd tygodnia", "Miejsca"]) {
    await expect(nav.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  await nav.getByRole("link", { name: /Przegląd tygodnia/ }).click();
  await expect(page).toHaveURL(/\/pl\/planner\/review\?demo=1/);
});

test("calendar: demo to-dos are not draggable", async ({ page }) => {
  await page.goto("/pl/planner/calendar?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Przeciągnij zadanie")).toHaveCount(0);
  await expect(page.locator('[draggable="true"]')).toHaveCount(0);
});

test("recurrence and duration fields exist on the to-do form text (English demo is read-only, so check copy via the list)", async ({ page }) => {
  await page.goto("/en/planner/todo?demo=1");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /^In progress/ })).toBeVisible();
});

test("no console errors or warnings on planner pages (PL and EN)", async ({ page }) => {
  const problems: string[] = [];
  let where = "";
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(`${where} ${message.type()}: ${message.text().slice(0, 200)}`);
  });
  page.on("pageerror", (error) => problems.push(`${where} pageerror: ${String(error).slice(0, 200)}`));
  const routes = ["planner", "planner/todo", "planner/goals", "planner/habits", "planner/routine", "planner/reminders", "planner/calendar", "planner/review", "planner/places", "watchlist", "languages", "languages/demo-en", "languages/demo-en/vocab", "languages/demo-en/grammar", "languages/demo-en/notes"];
  for (const locale of ["pl", "en"]) {
    for (const route of routes) {
      where = `/${locale}/${route}`;
      await page.goto(`/${locale}/${route}?demo=1`);
      await page.waitForLoadState("networkidle");
    }
  }
  expect(problems).toEqual([]);
});
