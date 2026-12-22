export type AuthCallbackKind = "recovery" | "confirmation";

export const PASSWORD_RECOVERY_COOKIE = "life_os_password_recovery";

const LOCALES = new Set(["pl", "en"]);

export function resolveAuthRedirect(
  value: string | null,
  origin: string,
  kind: AuthCallbackKind,
): string {
  const fallback =
    kind === "recovery" ? "/pl/update-password" : "/pl/login?confirmed=1";
  if (!value) return fallback;

  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return fallback;
    const segments = url.pathname.split("/").filter(Boolean);
    const locale = segments[0];
    if (!locale || !LOCALES.has(locale)) return fallback;

    const expected =
      kind === "recovery" ? "update-password" : "login";
    if (segments.length !== 2 || segments[1] !== expected) return fallback;

    return kind === "confirmation"
      ? `/${locale}/login?confirmed=1`
      : `/${locale}/update-password`;
  } catch {
    return fallback;
  }
}

export function localeFromAuthRedirect(value: string | null): "pl" | "en" {
  if (!value) return "pl";
  try {
    const pathname = value.startsWith("http")
      ? new URL(value).pathname
      : new URL(value, "http://local.invalid").pathname;
    return pathname.split("/").filter(Boolean)[0] === "en" ? "en" : "pl";
  } catch {
    return "pl";
  }
}
