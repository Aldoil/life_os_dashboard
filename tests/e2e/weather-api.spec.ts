import { expect, test } from "@playwright/test";

test("GET /api/v1/weather returns forecast with provenance meta", async ({
  request,
}) => {
  const response = await request.get("/api/v1/weather?locationId=poznan");
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.meta?.source).toContain("open-meteo");
  expect(body.meta?.asOf).toBeTruthy();
  expect(body.data?.locationId).toBe("poznan");
  expect(typeof body.data?.current?.temperatureC).toBe("number");
});