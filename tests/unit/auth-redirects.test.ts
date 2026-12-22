import { describe, expect, it } from "vitest";
import {
  localeFromAuthRedirect,
  resolveAuthRedirect,
} from "@/features/auth/redirects";

const origin = "https://life-os.example";

describe("auth callback redirects", () => {
  it("allows only the expected same-origin recovery page", () => {
    expect(
      resolveAuthRedirect(
        "https://life-os.example/en/update-password",
        origin,
        "recovery",
      ),
    ).toBe("/en/update-password");
    expect(
      resolveAuthRedirect("/pl/update-password", origin, "recovery"),
    ).toBe("/pl/update-password");
  });

  it("rejects external, protocol-relative and unrelated redirects", () => {
    expect(
      resolveAuthRedirect(
        "https://attacker.example/en/update-password",
        origin,
        "recovery",
      ),
    ).toBe("/pl/update-password");
    expect(
      resolveAuthRedirect(
        "//attacker.example/en/update-password",
        origin,
        "recovery",
      ),
    ).toBe("/pl/update-password");
    expect(resolveAuthRedirect("/pl", origin, "recovery")).toBe(
      "/pl/update-password",
    );
  });

  it("keeps confirmation redirects on the localized login page", () => {
    expect(resolveAuthRedirect("/en/login", origin, "confirmation")).toBe(
      "/en/login?confirmed=1",
    );
  });

  it("extracts only supported locales", () => {
    expect(localeFromAuthRedirect("/en/update-password")).toBe("en");
    expect(localeFromAuthRedirect("/de/update-password")).toBe("pl");
    expect(localeFromAuthRedirect("not a URL")).toBe("pl");
  });
});
