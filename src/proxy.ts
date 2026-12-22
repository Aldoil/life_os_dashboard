import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { routing } from "@/i18n/routing";
import { isLocalPreviewMode } from "@/lib/auth/local-preview";

const handleI18nRouting = createMiddleware(routing);

// Paths (locale-stripped) reachable without an authenticated session.
// The MFA challenge is a second step within the /login page itself (client
// component state), not a separate route, so it needs no extra entry here.
const PUBLIC_PATHS = [
  /^\/login$/,
  /^\/forgot-password$/,
  /^\/update-password$/,
];

/**
 * Edge-layer gate: redirects fully-unauthenticated requests to /login before
 * they ever reach a Server Component. This is cheap defense-in-depth, NOT
 * the authoritative check — AAL2 (MFA) and the single-owner id match are
 * re-verified server-side in every protected layout via
 * `requireOwnerSession()` (src/lib/auth/session.ts), per
 * docs/07_SECURITY_TESTING.md ("Single user is not a reason to skip auth").
 */
export default async function proxy(request: NextRequest) {
  const response = handleI18nRouting(request);

  if (isLocalPreviewMode()) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    // Misconfigured environment: fail open to the i18n-routed response so
    // the app renders a visible configuration error instead of a silent
    // middleware crash. Server-side checks still deny access to data.
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  const maybeLocale = segments[0];
  const isLocalePrefixed = (routing.locales as readonly string[]).includes(
    maybeLocale,
  );
  const rest = isLocalePrefixed ? segments.slice(1) : segments;
  const normalizedPath = rest.length === 0 ? "/" : `/${rest.join("/")}`;

  const isPublic = PUBLIC_PATHS.some((pattern) => pattern.test(normalizedPath));

  if (!isPublic && !user) {
    const locale = isLocalePrefixed ? maybeLocale : routing.defaultLocale;
    const loginUrl = new URL(`/${locale}/login`, request.url);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  // /auth/confirm is a locale-independent Supabase email callback and handles
  // its own owner check before redirecting into a localized page.
  matcher: [
    "/((?!api|auth/confirm|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
