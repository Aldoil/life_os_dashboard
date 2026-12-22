import { describe, expect, it } from "vitest";
import { timingSafeEqual } from "@/lib/crypto";

describe("timingSafeEqual", () => {
  it("returns true for identical strings", () => {
    expect(timingSafeEqual("Bearer secret-123", "Bearer secret-123")).toBe(true);
  });

  it("returns false for different strings of the same length", () => {
    expect(timingSafeEqual("Bearer secret-123", "Bearer secret-124")).toBe(false);
  });

  it("returns false for different lengths without throwing", () => {
    expect(timingSafeEqual("short", "a-much-longer-string")).toBe(false);
  });

  it("returns false comparing against an empty string", () => {
    expect(timingSafeEqual("", "Bearer secret")).toBe(false);
  });

  it("returns true comparing two empty strings", () => {
    expect(timingSafeEqual("", "")).toBe(true);
  });
});
