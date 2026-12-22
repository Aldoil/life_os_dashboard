"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";

/**
 * Browser Supabase client. Only ever constructed with the publishable key —
 * never the secret key. Used for the auth UI (sign-in, MFA challenge)
 * and any client-side TanStack Query refresh/mutations per
 * docs/02_ARCHITECTURE.md. Must not be imported by server-only modules.
 */
export function createClient() {
  const env = publicEnv();
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
