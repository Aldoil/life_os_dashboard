import { describe, expect, it } from "vitest";
import { signInSchema, mfaChallengeSchema } from "@/features/auth/schemas";

describe("signInSchema", () => {
  it("accepts a well-formed sign-in payload", () => {
    const result = signInSchema.safeParse({
      email: "owner@example.test",
      password: "correct horse battery staple",
      locale: "pl",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = signInSchema.safeParse({
      email: "not-an-email",
      password: "x",
      locale: "pl",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty password", () => {
    const result = signInSchema.safeParse({
      email: "owner@example.test",
      password: "",
      locale: "pl",
    });
    expect(result.success).toBe(false);
  });
});

describe("mfaChallengeSchema", () => {
  it("accepts a 6-digit code", () => {
    const result = mfaChallengeSchema.safeParse({
      code: "123456",
      factorId: "11111111-1111-1111-1111-111111111111",
      locale: "en",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a code with the wrong length", () => {
    const result = mfaChallengeSchema.safeParse({
      code: "12345",
      factorId: "f",
      locale: "en",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-numeric code", () => {
    const result = mfaChallengeSchema.safeParse({
      code: "12a456",
      factorId: "f",
      locale: "en",
    });
    expect(result.success).toBe(false);
  });

  it("trims surrounding whitespace before validating", () => {
    const result = mfaChallengeSchema.safeParse({
      code: " 123456 ",
      factorId: "f",
      locale: "en",
    });
    expect(result.success).toBe(true);
  });
});
