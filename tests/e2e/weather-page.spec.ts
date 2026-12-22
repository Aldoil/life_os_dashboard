import { expect, test } from "@playwright/test";

test("weather page renders live forecast or a clear unavailable state", async ({
  page,
}) => {
  const response = await page.goto("/pl/weather");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Najbliższe 24 godziny" }),
  ).toBeVisible();

  const attribution = page.getByText(/Open-Meteo/i);
  const unavailable = page.getByText(/Pogoda jest chwilowo niedostępna/i);
  await expect(attribution.or(unavailable).first()).toBeVisible({
    timeout: 15_000,
  });

  await expect(page.getByText("Warunki na drodze")).toBeVisible();
  await expect(
    page
      .getByText(/Open-Meteo · ECMWF|Prognoza drogowa chwilowo niedostępna/i)
      .first(),
  ).toBeVisible();
});