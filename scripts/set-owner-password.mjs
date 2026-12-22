/**
 * Sets the owner's password via the Supabase Admin API.
 * Run it yourself in a terminal: node scripts/set-owner-password.mjs
 *
 * The password is typed with hidden input, never passed as an argument, never
 * printed, and never written to disk. Secrets are read from the ignored
 * .env.local. Also marks the e-mail as confirmed.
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

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("Run this in an interactive terminal."));
      return;
    }
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          process.stdin.setRawMode(false);
          process.stdout.write("\n");
          process.exit(130);
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
        } else {
          value += char;
        }
      }
    };
    process.stdin.on("data", onData);
  });
}

const env = loadEnvLocal();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secret = env.SUPABASE_SECRET_KEY;
const ownerId = env.OWNER_USER_ID;

if (!url || !secret || !ownerId) {
  console.error("FAIL: missing URL, secret key or OWNER_USER_ID in .env.local");
  process.exit(1);
}

const password = await readHidden("Nowe hasło (min. 12 znaków, litera + cyfra): ");
const confirm = await readHidden("Powtórz hasło: ");

if (password !== confirm) {
  console.error("FAIL: hasła nie są identyczne.");
  process.exit(1);
}
if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error("FAIL: min. 12 znaków oraz co najmniej jedna litera i cyfra.");
  process.exit(1);
}

const admin = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { error } = await admin.auth.admin.updateUserById(ownerId, {
  password,
  email_confirm: true,
});

if (error) {
  console.error("FAIL:", error.message);
  process.exit(1);
}

console.log("OK: hasło właściciela ustawione, e-mail potwierdzony.");
console.log("Zaloguj się na /pl/login; przy pierwszym logowaniu pojawi się QR TOTP.");
