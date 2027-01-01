import { expect, test } from "@playwright/test";

test("sport shows an honest not-connected state without demo data", async ({
  page,
}) => {
  await page.goto("/pl/sport");
  await expect(
    page.getByRole("heading", { name: "Garmin nie jest jeszcze połączony" }),
  ).toBeVisible();
  await expect(page.getByText("TRYB DEMO")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Zobacz podgląd z danymi demo" }),
  ).toBeVisible();
});

test("demo preview is labeled and every sport view renders", async ({ page }) => {
  await page.goto("/pl/sport?demo=1");
  await expect(page.getByText(/TRYB DEMO — dane syntetyczne/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "w tym tygodniu",
  );

  for (const [tab, heading] of [
    ["Aktywności", /w ostatnich 28 dniach/],
    ["Regeneracja", /Ostatnia noc|Brak danych o śnie/],
    ["Analityka", /dni w ruchu/],
    ["Zawody", /Do startu|Start dzisiaj|Brak zaplanowanych/],
  ] as const) {
    await page.getByRole("link", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
    await expect(page.getByText(/TRYB DEMO/)).toBeVisible();
  }
});

test("activity detail shows effort, zones and same-sport trend in demo", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=activities");
  await expect(page.getByText("Wysiłek", { exact: true })).toBeVisible();
  await expect(page.getByText("Czas w strefach tętna")).toBeVisible();
  await expect(page.getByText(/Trend (tempa|średniego tętna)/).first()).toBeVisible();
  await expect(page.getByText("Odcinki 1 km")).toHaveCount(0);
});

test("exiting demo returns to the not-connected state", async ({ page }) => {
  await page.goto("/pl/sport?demo=1");
  await page.getByRole("link", { name: "Wyjdź z demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Garmin nie jest jeszcze połączony" }),
  ).toBeVisible();
});

test("sport renders in English", async ({ page }) => {
  await page.goto("/en/sport?demo=1");
  await expect(page.getByText(/DEMO MODE — synthetic data/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "this week",
  );
});

test("sleep bars show phase breakdown and legend on hover", async ({ page }) => {
  await page.goto("/pl/sport?demo=1");
  await expect(page.getByText("Głęboki").first()).toBeVisible();
  const bar = page.locator('div[role="img"][aria-label*=" min"]').last();
  await bar.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toBeVisible();
  await expect(tip).toContainText("REM");
  await expect(tip).toContainText("Lekki");
});

test("line charts show a tooltip on hover", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=recovery");
  const chart = page.getByRole("img", { name: "HRV" }).first();
  const box = await chart.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(page.getByRole("tooltip")).toBeVisible();
});

test("year heatmap shows a tooltip fully inside the card", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=analytics");
  const cell = page.locator('svg[aria-label="Każdy dzień treningowy"] rect[opacity]:not([opacity="0.06"])').first();
  await cell.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toBeVisible();
  await expect(tip).toContainText("min");
  const card = await tip.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const c = el.closest("section, article, div[class*='rounded-3xl']")!.getBoundingClientRect();
    return r.top >= c.top && r.bottom <= c.bottom;
  });
  expect(card).toBe(true);
});

test("stats by sport can be switched", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=analytics");
  await expect(page.getByText("Statystyki wg sportu")).toBeVisible();
  const chips = page.locator("#sport-stats ul a");
  expect(await chips.count()).toBeGreaterThan(1);
  await chips.nth(1).click();
  await expect(page.locator('#sport-stats a[aria-current="true"]')).toHaveText(await chips.nth(1).innerText());
  await expect(page.getByText("Ostatnie 12 tygodni")).toBeVisible();
});

test("overview shows a steps card with goal and a hover tooltip", async ({ page }) => {
  await page.goto("/pl/sport?demo=1");
  await expect(page.getByText("Kroki", { exact: true })).toBeVisible();
  await expect(page.getByText(/Cel [\d\s\u00a0]+ · \d+%/)).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Kroki" })).toBeVisible();
});

test("overview shows readiness components without a fake composite score", async ({ page }) => {
  await page.goto("/pl/sport?demo=1");
  await expect(page.getByText("Gotowość do treningu")).toBeVisible();
  await expect(page.getByText("Status HRV")).toBeVisible();
  await expect(page.getByText(/brak łącznego wyniku/)).toBeVisible();
});

test("monthly hours bars are stacked per sport with a legend and tooltip", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=analytics");
  const card = page.locator("section", { hasText: "Godziny wg miesiąca" }).first();
  await expect(card.locator("li", { hasText: "Bieganie" })).toBeVisible();
  await card.locator('div[role="img"][aria-label*=" min"]').last().hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toBeVisible();
  expect(await tip.locator("p").count()).toBeGreaterThan(2);
});

test("triathlon race shows per-discipline goals", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=races");
  const race = page.locator("li", { hasText: "Demo Triathlon 70.3" });
  await expect(race).toBeVisible();
  await expect(race).toContainText("Pływanie");
  await expect(race).toContainText("1.90 km");
  await expect(race).toContainText("Bieganie");
  await expect(race).toContainText("cel 5:10:00");
});

test("activities can be switched to a calendar with emojis, hover and day details", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=activities");
  await page.getByRole("link", { name: "Kalendarz" }).click();
  await expect(page.getByRole("link", { name: "Lista" })).toBeVisible();
  await page.getByRole("link", { name: "Poprzedni miesiąc" }).click();
  await expect(page.getByText("Podsumowanie miesiąca")).toBeVisible();
  await expect(page.getByText("Dni z treningiem")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const day = page.getByRole("button", { name: /: .*(min|h)/ }).first();
  await expect(day).toBeVisible();
  // Hover handlers attach on hydration; retry so a cold start cannot make this flaky.
  await expect(async () => {
    await day.hover();
    await expect(page.getByRole("tooltip")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await day.click();
  await expect(page.getByRole("link", { name: /(min|h \d\dm)/ }).first()).toBeVisible();
  await page.getByRole("link", { name: "Lista" }).click();
  await expect(page.getByText("90 dni")).toBeVisible();
});

test("recovery shows body battery after waking and before sleep with a tooltip", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=recovery");
  const card = page.locator("section", { hasText: "po przebudzeniu i przed snem" }).first();
  await expect(card.getByText("Po przebudzeniu").first()).toBeVisible();
  await expect(card.getByText("Przed snem").first()).toBeVisible();
  await card.getByRole("img", { name: /Po przebudzeniu \d+/ }).last().hover();
  await expect(page.getByRole("tooltip")).toContainText("Przed snem");
});

test("month summary filters by one or several sports and greys out the rest", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=activities&mode=calendar");
  await page.getByRole("link", { name: "Poprzedni miesiąc" }).click();
  // Client handlers attach on hydration; clicking earlier would be a silent no-op.
  await page.waitForLoadState("networkidle");
  const sessions = page.locator("dl dd").first();
  const all = Number(await sessions.innerText());
  const buttons = page.getByRole("button", { pressed: false }).filter({ hasText: /×/ });
  expect(await buttons.count()).toBeGreaterThan(2);

  await buttons.first().click();
  const one = Number(await sessions.innerText());
  expect(one).toBeGreaterThan(0);
  expect(one).toBeLessThan(all);
  // Count only the sport chips: the calendar grid may also show today as a pressed day cell.
  await expect(page.getByRole("button", { pressed: true }).filter({ hasText: /×/ })).toHaveCount(1);
  await expect(page.locator("li:has(button[aria-pressed=false]) button.grayscale").first()).toBeVisible();

  await page.getByRole("button", { pressed: false }).filter({ hasText: /×/ }).first().click();
  expect(Number(await sessions.innerText())).toBeGreaterThan(one);

  await page.getByRole("button", { name: /Wyczyść wybór/ }).click();
  expect(Number(await sessions.innerText())).toBe(all);
});

test("analytics defaults to the last 12 months and can switch to a calendar year", async ({ page }) => {
  await page.goto("/pl/sport?demo=1&view=analytics");
  const nav = page.getByRole("navigation", { name: "Okres" });
  await expect(nav.getByRole("link", { name: "Ostatnie 12 miesięcy" })).toHaveAttribute("aria-current", "true");
  await nav.getByRole("link", { name: /^20\d\d$/ }).first().click();
  await expect(page).toHaveURL(/period=20\d\d/);
  await expect(page.getByRole("navigation", { name: "Okres" }).getByRole("link", { name: /^20\d\d$/ }).first()).toHaveAttribute("aria-current", "true");
});
