import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

/**
 * Service-role Supabase client — bypasses RLS entirely. Server-only, and
 * must ONLY be used by:
 *   - the authenticated internal sync/scheduler routes (src/app/api/internal/sync/**),
 *   - migration/seed scripts.
 * Never import this from a user-facing route, Server Component, or Server
 * Action. Never expose the service role key to the client in any form.
 * See docs/07_SECURITY_TESTING.md: "Never use public service role variables."
 */
export function createServiceRoleClient() {
  const env = serverEnv();
  return createSupabaseClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
