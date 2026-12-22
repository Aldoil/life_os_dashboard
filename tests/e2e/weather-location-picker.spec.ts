import { expect, test } from "@playwright/test";

test("manual city selection persists and updates the dashboard", async ({
  page,
}) => {
  await page.route("**/api/v1/weather/locations**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: 3099434,
            name: "Gdańsk",
            region: "Pomorskie",
            country: "Polska",
            countryCode: "PL",
            latitude: 54.352,
            longitude: 18.6466,
            timezone: "Europe/Warsaw",
          },
        ],
      }),
    });
  });

  await page.goto("/pl/weather");
  await page.getByRole("button", { name: "Zmień miasto" }).click();
  await page.getByLabel("Wyszukaj miasto").fill("Gd");
  await page.getByRole("button", { name: /Gdańsk/ }).click();
  await expect(
    page.getByText("Lokalizacja pogody została zapisana."),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByText("Gdańsk, Pomorskie").first()).toBeVisible();

  await page.goto("/pl");
  await expect(page.getByText("Gdańsk, Pomorskie").first()).toBeVisible({
    timeout: 15_000,
  });
});

test("one-shot geolocation saves a location after explicit consent", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (
          success: PositionCallback,
        ) =>
          success({
            coords: {
              latitude: 52.4064,
              longitude: 16.9252,
              accuracy: 20,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: Date.now(),
          } as GeolocationPosition),
      },
    });
  });

  await page.goto("/pl/weather");
  await page.getByRole("button", { name: "Zmień miasto" }).click();
  await page.getByRole("button", { name: /Użyj mojej lokalizacji/ }).click();

  await expect(page.getByText("Moja lokalizacja").first()).toBeVisible();
  await expect(
    page.getByText("Lokalizacja pogody została zapisana."),
  ).toBeVisible();
});

test("geolocation denial shows a clear error and does not change location", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (
          _success: PositionCallback,
          error: PositionErrorCallback,
        ) =>
          error({
            code: 1,
            message: "Permission denied",
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          } as GeolocationPositionError),
      },
    });
  });

  await page.goto("/pl/weather");
  await page.getByRole("button", { name: "Zmień miasto" }).click();
  await page.getByRole("button", { name: /Użyj mojej lokalizacji/ }).click();

  await expect(
    page.getByText(/Sprawdź uprawnienia przeglądarki/),
  ).toBeVisible();
  await expect(page.getByText("Poznań").first()).toBeVisible();
});
