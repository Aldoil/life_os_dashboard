import { describe, expect, it } from "vitest";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

describe("local preview security boundary", () => {
  it("is enabled only when explicitly requested in development", () => {
    expect(
      isLocalPreviewMode({
        NODE_ENV: "development",
        LIFE_OS_LOCAL_PREVIEW: "true",
      }),
    ).toBe(true);
  });

  it("stays disabled in production deploys (no Playwright opt-in)", () => {
    expect(
      isLocalPreviewMode({
        NODE_ENV: "production",
        LIFE_OS_LOCAL_PREVIEW: "true",
      }),
    ).toBe(false);
  });

  it("allows production next start only when Playwright sets LIFE_OS_E2E_PREVIEW", () => {
    expect(
      isLocalPreviewMode({
        NODE_ENV: "production",
        LIFE_OS_LOCAL_PREVIEW: "true",
        LIFE_OS_E2E_PREVIEW: "true",
      }),
    ).toBe(true);
  });

  it("stays disabled in test NODE_ENV without development", () => {
    expect(
      isLocalPreviewMode({
        NODE_ENV: "test",
        LIFE_OS_LOCAL_PREVIEW: "true",
      }),
    ).toBe(false);
  });

  it("stays disabled by default in development", () => {
    expect(
      isLocalPreviewMode({
        NODE_ENV: "development",
        LIFE_OS_LOCAL_PREVIEW: undefined,
      }),
    ).toBe(false);
  });
});
