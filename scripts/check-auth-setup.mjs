/**
 * One-off local check: reads .env.local, never prints secret values.
 * Usage: node scripts/check-auth-setup.mjs
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const env = {};
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return env;
}

function maskUuid(id) {
  if (!id || id.length < 12) return "(invalid)";
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

function maskEmail(email) {
  if (!email || !email.includes("@")) return "(none)";
  const [local, domain] = email.split("@");
  return `${local?.slice(0, 2) ?? ""}***@${domain}`;
}

const env = loadEnvLocal();
const preview = env.LIFE_OS_LOCAL_PREVIEW === "true";
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = env.SUPABASE_SECRET_KEY;
const ownerId = env.OWNER_USER_ID;

console.log("LIFE_OS_LOCAL_PREVIEW:", preview);
console.log("Supabase URL:", url ?? "(missing)");
console.log("OWNER_USER_ID:", maskUuid(ownerId));

if (!url || !secret || !ownerId) {
  console.error("FAIL: missing URL, secret key, or OWNER_USER_ID in .env.local");
  process.exit(1);
}

const admin = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: userData, error: userError } =
  await admin.auth.admin.getUserById(ownerId);

if (userError || !userData?.user) {
  console.error(
    "FAIL: no Auth user for OWNER_USER_ID — check UUID matches Authentication → Users",
  );
  if (userError) console.error("  ", userError.message);
  process.exit(1);
}

console.log("Auth user: found");
console.log("  email:", maskEmail(userData.user.email));
console.log("  confirmed:", Boolean(userData.user.email_confirmed_at));

const { data: profile, error: profileError } = await admin
  .from("owner_profile")
  .select("id, locale, timezone")
  .eq("id", ownerId)
  .maybeSingle();

if (profileError) {
  console.error("FAIL: owner_profile query:", profileError.message);
  process.exit(1);
}

console.log(
  "owner_profile:",
  profile ? "row exists" : "MISSING (trigger may not have run — add user after migration)",
);

// Publishable client smoke: reach Auth API (no password).
const anon = createClient(url, publishable ?? "", {
  auth: { autoRefreshToken: false, persistSession: false },
});
const bogus = await anon.auth.signInWithPassword({
  email: "definitely-not-a-user@invalid.local",
  password: "wrong-password-123",
});
const authReachable =
  bogus.error?.message && !bogus.error.message.includes("fetch failed");
console.log("Auth API reachable (publishable key):", authReachable ? "yes" : "no");

console.log("");
console.log(
  "Note: app login also requires TOTP; the first successful password login starts enrollment.",
);