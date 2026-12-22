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

  it.each(["production", "test"] as const)(
    "stays disabled in %s even when the flag is true",
    (nodeEnv) => {
      expect(
        isLocalPreviewMode({
          NODE_ENV: nodeEnv,
          LIFE_OS_LOCAL_PREVIEW: "true",
        }),
      ).toBe(false);
    },
  );

  it("stays disabled by default in development", () => {
    expect(
      isLocalPreviewMode({
        NODE_ENV: "development",
        LIFE_OS_LOCAL_PREVIEW: undefined,
      }),
    ).toBe(false);
  });
});
