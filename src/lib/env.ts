import { z } from "zod";

/**
 * Centralized, validated environment access. Fail fast at boot with a clear
 * error instead of leaking `undefined` into auth/crypto code paths.
 *
 * `server-only` guard is intentionally NOT imported here because
 * `NEXT_PUBLIC_*` values are also needed by the browser client; server-only
 * secrets are isolated in `serverEnv` below and that object must never be
 * imported from a client component (enforced by `src/lib/server-only-guard.ts`
 * import at its definition site).
 */

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
});

const serverEnvSchema = publicEnvSchema.extend({
  // Server-only. Never expose to the client bundle (no NEXT_PUBLIC_ prefix).
  SUPABASE_SECRET_KEY: z.string().startsWith("sb_secret_"),
  // The single approved owner's Supabase auth user id (uuid). Every
  // authenticated route must verify the session user matches this id.
  OWNER_USER_ID: z.string().uuid(),
  // 32-byte (base64) key used for AEAD-encrypting stored integration
  // credentials (docs/07_SECURITY_TESTING.md). Generated and stored outside
  // Git; rotate via a documented procedure, never log it.
  CREDENTIALS_ENCRYPTION_KEY: z.string().min(32),
  // Shared secret the cron dispatcher presents to /api/internal/sync routes.
  // Optional in G1 because no adapter calls this route yet; required before
  // any sync route does real work (G3+).
  SYNC_DISPATCH_SECRET: z.string().min(16).optional(),
  // Garmin Personal API key (server-only, optional until the G3 adapter is enabled).
  GARMIN_PERSONAL_API_KEY: z.string().min(10).optional(),
});

function readPublicEnv() {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      `Missing/invalid public environment variables: ${parsed.error.message}. ` +
        "Copy .env.example to .env.local and fill in your local Supabase project values.",
    );
  }
  return parsed.data;
}

function readServerEnv() {
  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    OWNER_USER_ID: process.env.OWNER_USER_ID,
    CREDENTIALS_ENCRYPTION_KEY: process.env.CREDENTIALS_ENCRYPTION_KEY,
    SYNC_DISPATCH_SECRET: process.env.SYNC_DISPATCH_SECRET,
    GARMIN_PERSONAL_API_KEY: process.env.GARMIN_PERSONAL_API_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      `Missing/invalid server environment variables: ${parsed.error.message}. ` +
        "See .env.example. Never commit real values.",
    );
  }
  return parsed.data;
}

export const publicEnv = readPublicEnv;
export const serverEnv = readServerEnv;
