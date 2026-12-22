/**
 * Verifies the Garmin Personal API key WITHOUT printing it or any token.
 * Uses only the documented token endpoint (docs/G0_DISCOVERY.md §1):
 *   POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token
 *   Authorization: ApiKey <key>
 * Prints status and the names (not values) of the response fields.
 *
 * Run: node scripts/check-garmin-key.mjs
 */
import { readFileSync } from "node:fs";

const TOKEN_URL =
  "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";

function readKey() {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("GARMIN_PERSONAL_API_KEY=")) {
      return trimmed
        .slice("GARMIN_PERSONAL_API_KEY=".length)
        .trim()
        .replace(/^["']|["']$/g, "");
    }
  }
  return null;
}

const key = readKey();
if (!key) {
  console.error("FAIL: GARMIN_PERSONAL_API_KEY missing in .env.local (save the file?).");
  process.exit(1);
}

try {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `ApiKey ${key}` },
    signal: AbortSignal.timeout(15_000),
  });
  console.log(`HTTP ${response.status}`);
  if (!response.ok) {
    console.error("FAIL: key rejected or service unavailable (no body printed).");
    process.exit(1);
  }
  const body = await response.json().catch(() => null);
  if (body && typeof body === "object") {
    console.log("Response fields:", Object.keys(body).join(", "));
    const expires = body.expires_in ?? body.expiresIn;
    if (expires != null) console.log("Token lifetime (s):", expires);
  }
  console.log("OK: key is valid, a token can be issued (token not printed).");
} catch (error) {
  console.error("FAIL: request error:", error instanceof Error ? error.name : "unknown");
  process.exit(1);
}
