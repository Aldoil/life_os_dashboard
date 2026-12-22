import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";

/**
 * Server Component / Route Handler / Server Action Supabase client. Reads
 * the user's session from cookies via @supabase/ssr. Uses the publishable
 * key + the user's own session, so Postgres RLS is what actually protects
 * data — this client has no elevated privileges.
 *
 * Server Components cannot set cookies; `setAll` is a no-op there and is
 * expected to throw/ignore per the Next.js docs when called outside a
 * Server Action or Route Handler. Session refresh itself happens in
 * `src/middleware.ts`, which *can* write cookies on every request.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const env = publicEnv();

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component rendering phase; the
            // middleware session refresh already covers cookie writes.
          }
        },
      },
    },
  );
}
