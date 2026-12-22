import { afterEach, describe, expect, it, vi } from "vitest";
import { publicEnv, serverEnv } from "@/lib/env";

const REQUIRED_SERVER_VARS = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test-key",
  SUPABASE_SECRET_KEY: "sb_secret_test-key",
  OWNER_USER_ID: "ee216e1a-6068-4de9-8657-8145088de23e",
  CREDENTIALS_ENCRYPTION_KEY: "x".repeat(32),
};

describe("env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("publicEnv throws a clear error when a public var is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(() => publicEnv()).toThrow(/Missing\/invalid public environment variables/);
  });

  it("publicEnv succeeds with valid values", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", REQUIRED_SERVER_VARS.NEXT_PUBLIC_SUPABASE_URL);
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      REQUIRED_SERVER_VARS.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
    expect(publicEnv()).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: REQUIRED_SERVER_VARS.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        REQUIRED_SERVER_VARS.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    });
  });

  it("serverEnv rejects a non-uuid OWNER_USER_ID", () => {
    for (const [key, value] of Object.entries(REQUIRED_SERVER_VARS)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("OWNER_USER_ID", "not-a-uuid");
    expect(() => serverEnv()).toThrow(/Missing\/invalid server environment variables/);
  });

  it("serverEnv rejects a too-short encryption key", () => {
    for (const [key, value] of Object.entries(REQUIRED_SERVER_VARS)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("CREDENTIALS_ENCRYPTION_KEY", "too-short");
    expect(() => serverEnv()).toThrow(/Missing\/invalid server environment variables/);
  });

  it("serverEnv succeeds with all required values present", () => {
    for (const [key, value] of Object.entries(REQUIRED_SERVER_VARS)) {
      vi.stubEnv(key, value);
    }
    expect(serverEnv().OWNER_USER_ID).toBe(REQUIRED_SERVER_VARS.OWNER_USER_ID);
  });
});
