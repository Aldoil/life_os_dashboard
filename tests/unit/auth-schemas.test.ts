import { describe, expect, it } from "vitest";
import {
  mfaChallengeSchema,
  passwordResetRequestSchema,
  signInSchema,
  updatePasswordSchema,
} from "@/features/auth/schemas";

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

describe("password recovery schemas", () => {
  it("accepts a reset request without exposing account existence", () => {
    expect(
      passwordResetRequestSchema.safeParse({
        email: "owner@example.test",
        locale: "pl",
      }).success,
    ).toBe(true);
  });

  it("rejects unsupported locales and malformed email", () => {
    expect(
      passwordResetRequestSchema.safeParse({
        email: "bad",
        locale: "de",
      }).success,
    ).toBe(false);
  });

  it("accepts matching strong passwords", () => {
    expect(
      updatePasswordSchema.safeParse({
        password: "long-secure-passphrase-2027",
        confirmPassword: "long-secure-passphrase-2027",
        locale: "en",
      }).success,
    ).toBe(true);
  });

  it("rejects short, digit-free and mismatched passwords", () => {
    const payload = {
      confirmPassword: "abcdefghijkl",
      locale: "pl",
    };
    expect(
      updatePasswordSchema.safeParse({
        ...payload,
        password: "short1",
        confirmPassword: "short1",
      }).success,
    ).toBe(false);
    expect(
      updatePasswordSchema.safeParse({
        ...payload,
        password: "abcdefghijkl",
      }).success,
    ).toBe(false);
    expect(
      updatePasswordSchema.safeParse({
        ...payload,
        password: "abcdefghijkl1",
      }).success,
    ).toBe(false);
  });
});
