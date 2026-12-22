/**
 * Read-only capability probe for the Garmin Personal API (G3 discovery).
 * Endpoints come from the official OpenAPI spec embedded in
 * https://developer.garmin.com/gc-developer-program/personal/swagger-docs
 * (verified 2026-12-22, see docs/G0_DISCOVERY.md).
 *
 * Privacy: prints ONLY field names/types, counts and date coverage. Never keys,
 * tokens or health values. Run it yourself: node scripts/probe-garmin.mjs
 */
import { readFileSync } from "node:fs";

const BASE = "https://personal.connectapi.garmin.com";
const TOKEN_URL = `${BASE}/personalapitoken-service/personal-api/personal-api-key/token`;

function readKey() {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const t = line.trim();
    if (t.startsWith("GARMIN_PERSONAL_API_KEY=")) {
      return t.slice(24).trim().replace(/^["']|["']$/g, "");
    }
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => iso(new Date(Date.now() - n * 86_400_000));

/** Structure only: key names and primitive kinds, arrays merged. */
function shape(value, depth = 0) {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const merged = {};
    for (const item of value.slice(0, 20)) {
      const s = shape(item, depth + 1);
      if (s && typeof s === "object") Object.assign(merged, s);
      else merged.__item = s;
    }
    return { [`[${value.length}]`]: depth > 2 ? "…" : merged };
  }
  if (typeof value === "object") {
    if (depth > 3) return "{…}";
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, shape(v, depth + 1)]),
    );
  }
  return typeof value;
}

function flatten(obj, prefix = "", out = []) {
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
    }
  } else {
    out.push(`${prefix}:${obj}`);
  }
  return out;
}

process.on("uncaughtException", (error) => {
  console.error("FAIL:", error?.name ?? "error");
  process.exit(1);
});

const key = readKey();
if (!key) {
  console.error("FAIL: GARMIN_PERSONAL_API_KEY missing in .env.local");
  process.exit(1);
}

const tokenResponse = await fetch(TOKEN_URL, {
  method: "POST",
  headers: { Authorization: `ApiKey ${key}` },
});
if (!tokenResponse.ok) {
  console.error(`FAIL: token HTTP ${tokenResponse.status}`);
  process.exit(1);
}
// The token endpoint returns the access token as plain text (a JWT), not JSON.
const tokenText = (await tokenResponse.text()).trim();
let accessToken = tokenText;
let scheme = "Bearer";
if (tokenText.startsWith("{")) {
  const tokenBody = JSON.parse(tokenText);
  console.log("Token response fields:", Object.keys(tokenBody).join(", "));
  accessToken = tokenBody.access_token ?? tokenBody.accessToken ?? tokenBody.token;
  scheme = tokenBody.token_type ?? "Bearer";
} else {
  console.log("Token response: plain-text token (JWT), length", tokenText.length);
}
if (!accessToken) {
  console.error("FAIL: no access token recognised");
  process.exit(1);
}

async function get(label, path, query = {}) {
  const qs = new URLSearchParams(query).toString();
  const url = `${BASE}${path}${qs ? `?${qs}` : ""}`;
  await sleep(500);
  try {
    const response = await fetch(url, {
      headers: { Authorization: `${scheme} ${accessToken}`, Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      /* non-JSON body: ignore */
    }
    console.log(`\n### ${label}  [HTTP ${response.status}]`);
    if (response.status === 429) console.log("rate limited; retry-after:", response.headers.get("retry-after"));
    if (body != null) console.log(JSON.stringify(shape(body), null, 1).slice(0, 2500));
    return { status: response.status, body };
  } catch (error) {
    console.log(`\n### ${label}  [ERROR ${error.name}]`);
    return { status: 0, body: null };
  }
}

const from7 = daysAgo(8);
const to = daysAgo(1);

// Activities: recent list, detail, and history depth.
const list = await get("activities (recent 5)", "/activitylist-service/activities/search/activities", {
  start: "0",
  limit: "5",
  startDate: daysAgo(30),
  endDate: to,
});
const firstId = Array.isArray(list.body) ? list.body[0]?.activityId : undefined;
if (firstId != null) {
  await get("activity detail", `/activity-service/activity/${firstId}`);
}
await get("activity summary range (7d)", `/wellnessactivity-service/activity/summary/range/${from7}/${to}`);

console.log("\n=== HISTORY DEPTH (record counts only) ===");
for (const [label, back] of [["1 month", 30], ["6 months", 180], ["1 year", 365], ["2 years", 730], ["3 years", 1095]]) {
  const r = await get(`activities ~${label} ago (10-day window)`, "/activitylist-service/activities/search/activities", {
    start: "0",
    limit: "50",
    startDate: daysAgo(back + 10),
    endDate: daysAgo(back),
  });
  console.log(`>> ${label}: HTTP ${r.status}, activities=${Array.isArray(r.body) ? r.body.length : "n/a"}`);
}
for (const [label, back] of [["1 month", 30], ["1 year", 365], ["2 years", 730]]) {
  const r = await get(`sleep summaries ~${label} ago`, "/sleep-service/sleep/dailySleepSummariesByDate", {
    startDate: daysAgo(back + 7),
    endDate: daysAgo(back),
  });
  const body = r.body;
  const count = Array.isArray(body) ? body.length : Array.isArray(body?.dailySleepDTOs) ? body.dailySleepDTOs.length : "n/a";
  console.log(`>> sleep ${label}: HTTP ${r.status}, entries=${count}`);
}

// Recovery metrics, last 7 days.
await get("sleep summaries (7d)", "/sleep-service/sleep/dailySleepSummariesByDate", { startDate: from7, endDate: to });
await get("sleep (one night)", "/sleep-service/sleep/dailySleep", { date: to });
await get("HRV daily (7d)", `/hrv-service/hrv/daily/${from7}/${to}`);
await get("stress daily (7d)", `/usersummary-service/stats/stress/daily/${from7}/${to}`);
await get("daily summaries (7d)", "/usersummary-service/v2/dailysummaries", { startDate: from7, endDate: to });
await get("body battery (7d)", "/wellness-service/wellness/bodyBattery/reports/daily", { startDate: from7, endDate: to });
await get("daily heart rate", "/wellness-service/wellness/dailyHeartRate", { date: to });
await get("VO2max daily (90d, no sport filter)", `/metrics-service/metrics/maxmet/daily/${daysAgo(90)}/${to}`);
await get("fitness age", `/fitnessage-service/fitnessage/v2/${to}`);
await get("HR zones", "/biometric-service/heartRateZones/v2");

console.log("\nDone. Only structure/counts were printed; no values, keys or tokens.");
void flatten;
