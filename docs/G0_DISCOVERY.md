# G0 — Provider discovery and capability matrix

Checked on: 2026-12-21. Method: official public documentation only, fetched live (no account login, no
credentials, no scraping). Account-level verification (actually calling the API with the owner's real
credentials) is **not performed by the agent** per `AGENTS.md`/`docs/07_SECURITY_TESTING.md` — those steps
are listed as "Owner manual steps" below and must be done by the owner outside this chat, with sanitized
evidence (schema shape, field names, counts) pasted back, never raw tokens or payloads.

Legend for `access_state`: `verified_public` (official docs confirm shape/terms), `blocked` (confirmed
unavailable / discontinued), `needs_owner_test` (public docs insufficient to confirm feasibility for this
use case — requires a private account check), `fallback_required` (primary path blocked, fallback adopted).

## 1. Garmin Personal API — Sport module (G3)
`provider=Garmin | feature=activities/health/sleep/HRV/RHR/stress/Body Battery | url=https://developer.garmin.com/gc-developer-program/personal/personal-faq/ | checked_on=2026-12-21 | access_state=verified_public (terms) / needs_owner_test (actual fields+history) | history=unconfirmed (public FAQ doesn't state backfill depth) | limit=rate-limited, not numerically published; token 24h, no refresh token, key expiry 30/90/180/365d | retention=non-commercial personal use only, owner responsible for storage/security | cost=free key generation, no stated usage fee | fallback=Garmin FIT/CSV manual export`

Verified facts (official FAQ, re-read 2026-12-21):
- Self-service: generate a **Personal API key** on Garmin Connect Web → exchange it for an OAuth2 **access
  token valid ≤24h** via `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token`
  with header `Authorization: ApiKey <key>`. **No refresh token** — the app must re-mint a token every ≤24h
  using the stored key (key itself expires per the chosen period and is shown only once).
- Personal, non-commercial use only; deriving personal insights/training recommendations is explicitly
  permitted; sending data to a third-party AI (e.g. OpenAI) is allowed by Garmin's terms but is the owner's
  responsibility re: that AI provider's own data-use terms — and AGENTS.md separately disables any embedded
  AI / automatic export to AI in v1 regardless.
- Rate limits exist but are not numerically published; app must be defensive (backoff, bounded retries).
- Not all Garmin Connect app fields are guaranteed present in the API; absent fields must map to `null`, not
  zero, matching `docs/02_ARCHITECTURE.md`'s sync contract.
- Swagger/endpoint catalog (`.../personal/swagger-docs`) could not be fetched in this session (fetch timed
  out) — **owner or next session must re-fetch it before G3** to enumerate exact endpoints/response shapes
  for activities, sleep, HRV, RHR, stress, Body Battery, VO2max by sport, and pagination parameters.

Owner manual steps (private, outside this chat):
1. Generate a Personal API key on Garmin Connect Web; store it only in a local secret manager / deployment
   secret store, never in chat or the repo.
2. Perform one real read of: activity list (with date-range pagination), one activity detail, sleep,
   HRV/RHR/stress/Body Battery for a recent date. Record field names present/absent and one sanitized sample
   shape (no real health values) back into this file's evidence table at G3 time.
3. Confirm whether historical backfill (2 years, per the test dataset requirement) is actually retrievable
   or only recent-window data — this changes the G3 backfill design.

### 1a. Garmin Personal API — owner capability test (2026-12-22, evidence)
Endpoints taken from the official OpenAPI spec embedded in the Swagger page (server
`https://personal.connectapi.garmin.com`); token endpoint returns a **plain-text JWT** (not JSON) used as
`Authorization: Bearer`. Probe: `scripts/probe-garmin.mjs` (read-only; prints structure and counts only).
All probed endpoints returned HTTP 200 with the owner's key (24 GET endpoints in the spec; none write).

| Need | Endpoint | Fields confirmed (names only) |
|---|---|---|
| Activity list | `GET /activitylist-service/activities/search/activities` (start, limit, startDate, endDate, activityType, sortOrder…) | activityId, activityName, startTimeLocal/GMT, activityType.typeKey/parentTypeId, distance, duration, elapsedDuration, movingDuration, averageSpeed, averageHR, maxHR, elevationGain/Loss, min/maxElevation, avgPower, normPower, aerobic/anaerobicTrainingEffect, activityTrainingLoad, hrTimeInZone_1..5, splitSummaries, cadence, lapCount, isParent (multisport), summarizedExerciseSets (strength), manufacturer |
| Activity detail | `GET /activity-service/activity/{id}` | summaryDTO (same core metrics), metadataDTO, timeZoneUnitDTO; **no per-second/km time series** |
| Original file | `GET /download-service/files/activity/{id}` | FIT file (needed for HR/pace/elevation charts and exact splits; requires a FIT parser, not yet evaluated) |
| Sleep | `GET /sleep-service/sleep/dailySleepSummariesByDate`, `/dailySleep` | calendarDate, sleepTimeSeconds, deep/light/rem/awake seconds, sleep start/end timestamps, sleepScores.overall.value, avgSleepStress, avgHeartRate |
| HRV | `GET /hrv-service/hrv/daily/{from}/{to}` | lastNightAvg, lastNight5MinHigh, baseline (balancedLow/Upper), status |
| Stress | `GET /usersummary-service/stats/stress/daily/{from}/{to}` | overallStressLevel, high/medium/low/rest durations |
| Resting HR, Body Battery summary | `GET /usersummary-service/v2/dailysummaries` | heartRate.restingValue/min/max, bodyBattery.min/max/latest/charged/drained, stress.avgLevel, intensityMinutes, steps, calories |
| Body Battery curve | `GET /wellness-service/wellness/bodyBattery/reports/daily` | per-day value arrays with timestamps |
| VO2max | `GET /metrics-service/metrics/maxmet/daily/{from}/{to}` | generic.vo2MaxValue/vo2MaxPreciseValue + sport/subSport; `cycling` present as null for this account |
| HR zones | `GET /biometric-service/heartRateZones/v2` | zone1..5 floors, maxHeartRateUsed, lactateThresholdHeartRateUsed |

Range limits (HTTP 400 when exceeded): sleep ≤ 31 days per request (60 rejected); stress ≤ 14 days
accepted, 28 rejected; HRV and daily summaries accepted ≥ 180 days; VO2max 180 days ok, 400 rejected.
Backfill must therefore be chunked per endpoint.

History depth for this account: activities and daily summaries reach back to 2025-02-12 (sparse early on);
sleep records were found from about 2026-06; HRV/VO2max verified for the last 180 days. Missing days must
stay `null`, never zero.

Not available from this API (so not promised in the UI): race predictor / endurance score, a Garmin
"training status" label, per-km splits and HR/pace curves without parsing FIT files, races/events (kept in
the local `races` table), calendar plans (local, G4).

## 2. Strava — optional, disabled by default
`provider=Strava | feature=activities (optional cross-check) | url=https://www.strava.com/legal/api | checked_on=2026-12-21 | access_state=verified_public (general agreement) / needs_owner_test (caching/derived-analytics specifics) | cost=free today, Strava reserves right to start charging with notice | fallback=none needed, Garmin is independent source`

Verified facts: current API Agreement (effective 2026-06-01) confirms API access is free today but Strava
"reserves the right to charge... in the future"; use is "a privilege, not a right" and can be modified or
revoked at any time; a user's Strava Data may only be shown to that same user, not other users/third
parties. The **Strava API Policy** (caching duration, deletion-on-revoke, and derived-analytics/AI rules in
detail) is incorporated by reference but is a separate document not fetched in this session — **must be read
before any Strava integration is enabled**, consistent with `AGENTS.md`: "Strava disabled by default; no
Strava-derived AI export." Decision: keep Strava out of scope entirely for v1 (Garmin is the sole sport
source); revisit only with an explicit ADR if the owner wants Strava-only metrics later.

**Update 2026-12-22 — API Policy read (https://www.strava.com/legal/api_policy, effective 2026-06-01):**
cache of Strava Data ≤ 7 days and no persistent storage/index (§5.5, §6.2); no aggregation, analytics or
combining with other data (§5.4); no AI use of any kind incl. derived data (§5.3); display only to the
authenticated user (§2.3); deletion within 30 days of revoke and user deletions reflected within 48 h
(§6.3, §7.4); default app is "Single Player Mode" (athlete capacity 1; 100 req/15 min, 1000/day non-upload).
Consequence: Strava data cannot feed the Sport history, charts or monthly/yearly statistics. **Owner decision
2026-12-22: do not integrate Strava; get Zwift rides through Garmin Connect** (Zwift's official
"Connections → Garmin Connect" upload; no public Zwift API for individuals). Owner Garmin data checked the same day
(277 activities, 31 `cycling`, 0 `virtual_ride`/`indoor_cycling`, none from Zwift) → Zwift is not linked yet.
Mapper already maps `virtual_ride`/`indoor_cycling` to the canonical `indoor_cycling`. Open risk: a ride recorded by
both the watch and Zwift would appear twice; dedup (same sport, start within 5 min) is to be added if observed.

## 3. Banking — Finance module (G6)
Two candidates per `docs/05_INTEGRATIONS.md`; both need owner-side account tests, and one material gap was
found:

### 3a. Lunch Flow
`provider=LunchFlow | feature=balances/accounts/transactions/holdings | url=https://www.lunchflow.app/ | checked_on=2026-12-21 | access_state=needs_owner_test (access model ambiguous) | cost=$34.99/yr billed annually ($2.92/mo equiv.) for 2 connections + $10/yr per extra connection | fallback=Enable Banking or manual CSV`

Verified facts:
- Pricing page confirms an **"Individual"** plan at $2.92/mo ($34.99/yr) with **2 connections included,
  +$10.00/year per extra connection**, daily automatic sync, 7-day free trial, and explicitly "Sync to
  unlimited destinations" (Lunch Money, YNAB, Actual Budget, **Google Sheets**).
- Separately, the site documents a **"Platform API"** (`api.lunchflow.app`, REST, OAuth connect flow:
  `POST /v1/users`, `GET /v1/accounts`, `GET /v1/accounts/:id/transactions`, `GET /v1/accounts/:id/balance`,
  `GET /v1/accounts/:id/holdings`) under a **"For developers & teams" → Custom pricing** tier, distinct from
  the $2.92/mo Individual tier.
- **Open risk, flagged for owner decision**: it is not confirmed from public pages whether the cheap
  Individual tier exposes the Platform API directly for a custom app (LIFE OS), or whether it only syncs to
  a fixed list of destination apps (Lunch Money/YNAB/Actual/Google Sheets), with the raw API reserved for the
  higher, undisclosed-price "developers & teams" tier. If only the destination-sync model is available in
  budget, the realistic in-budget path is **Lunch Flow → Google Sheets → LIFE OS reads the sheet** (via
  Google Sheets API, already needed for no other purpose here) rather than a direct bank adapter — this
  changes the G6 adapter design materially.
- Coverage pages for Erste Bank Polska and PKO Bank Polski exist and list the bank by name with "read-only
  access through regulated providers", confirming they are *supported institutions*, but do not state Revolut
  Poland coverage or enumerate exact available fields/history/currencies — needs an owner test.
- Billing is annual prepayment in GBP/USD/EUR; PLN-equivalent total and any FX/tax must be checked at actual
  checkout before purchase, per budget gate rules.

### 3b. Enable Banking
`provider=EnableBanking | feature=balances/accounts/transactions | url=https://enablebanking.com/docs/api/linked-accounts | checked_on=2026-12-21 | access_state=needs_owner_test | cost=unconfirmed for restricted/individual use | fallback=CSV export per bank`

Verified facts: Enable Banking supports a **"restricted" application mode** for exactly this use case —
register a production application, then "activate by linking accounts" (your own accounts) via the bank's
own authorization page; the app becomes "Active" in **restricted mode**, meaning *only* accounts you've
personally linked can be fetched, no broader production agreement/contract needed for personal use. Pricing
for this restricted/individual path is not published on the fetched page and must be confirmed directly with
Enable Banking or in their dashboard before counting it against the PLN 50/month budget.

Owner manual steps (either candidate): register privately, link Erste/PKO/Revolut accounts, pull one real
statement/balance read, record sanitized field names + actual monthly/annual cost including tax/FX, and
confirm whether the direct-API or sheet-relay model applies before G6 design is finalized.

## 4. Google Calendar — Planner module (G5)
`provider=Google Calendar | feature=read calendars/events, recurrence, incremental sync | url=https://developers.google.com/calendar/api/guides/overview | checked_on=2026-12-21 | access_state=verified_public | cost=free for this usage volume | fallback=none needed`

Verified facts: REST API confirmed current, resources are Event/Calendar/CalendarList/Settings/ACL as
documented; read-only scopes exist (`calendar.readonly` / `calendar.events.readonly`). Recurrence/exception
handling and incremental sync (`syncToken`) are documented API features and must be exercised with a real
personal-account OAuth consent screen (Testing/Production publishing status, token expiry behavior for
"Testing" apps is time-limited and is a common integration gotcha) — owner must register an OAuth client in
Google Cloud Console privately and grant consent to their own account only.

## 5. iCloud Calendar (CalDAV) — Planner module (G5)
`provider=iCloud CalDAV | feature=read calendars/events via app-specific password | url=https://support.apple.com/en-us/102654 | checked_on=2026-12-21 | access_state=verified_public (auth mechanism) / needs_owner_test (CalDAV read-only enforcement, discovery URL, sync-token support) | cost=free | fallback=manual ICS import`

Verified facts: app-specific passwords require 2FA on the Apple Account, are generated/revoked at
`account.apple.com`, up to 25 active at once, and are automatically revoked if the primary password changes.
Apple's CalDAV endpoint discovery, TLS behavior, per-calendar read vs write enforcement, recurrence handling,
and whether a sync-token/ctag mechanism is exposed are **not covered by this support page** — this is
protocol-level CalDAV behavior, not an Apple developer doc, so it must be verified empirically against the
owner's real account (read-only enforced at the *application* level, since the credential itself could write,
per `docs/05_INTEGRATIONS.md`).

## 6. XTB — Markets module (G7)
`provider=XTB | feature=portfolio import | url=https://www.xtb.com/pl/centrum-pomocy/... | checked_on=2026-12-21 | access_state=blocked (confirmed) | cost=n/a | fallback=manual ledger / account statement export, no xAPI`

Verified facts: XTB help center confirms, updated 2026-04-15: **"Dostęp do API nie jest już dostępny. Usługa
została wyłączona 14 marca 2025 r."** (API access discontinued 2025-03-14) — matches the spec. No automated
strategies/Expert Advisors, no copy trading, no investment advice offered either. Confirms `docs/05_INTEGRATIONS.md`'s
instruction: never use the old xAPI; rely on a manual export/ledger entry fallback for G7.

## 7. Twelve Data — Markets module (G7)
`provider=TwelveData | feature=quotes (AFRM, AAPL, AMZN, NVDA, AMD, AVGO, TSM, benchmarks, UCITS ISIN/MIC, GPW, gold/silver) | url=https://twelvedata.com/pricing | checked_on=2026-12-21 | access_state=verified_public | cost=Basic $0/mo | fallback=manual reference price if instrument unsupported`

Verified facts: **Basic (free)** individual/personal-use plan confirmed at **8 API credits/min, 800/day**,
real-time US equities/ETFs/forex/crypto, "internal non-display usage" only (consistent with a private
dashboard, not a public site). Only **3 markets** are covered on Basic (vs 26+ on paid Grow at $79/mo+,
confirmed from current pricing table, not the $29/mo figure in the original spec — **price has increased
since the spec was written**; Grow is still far outside the PLN 50/month budget regardless). GPW (Polish
exchange) and European UCITS ISIN/MIC coverage require "Grow"+ tiers (26+ markets) — **Basic likely does not
cover GPW indices or European UCITS funds**, which is a gap vs the product's stated instrument list. Needs an
owner test against the free tier with the exact symbols before G7 to confirm which instruments resolve and
which need the manual-reference-price fallback.

## 8. Stooq — Markets module fallback (G7)
`provider=Stooq | feature=GPW/Polish instrument quotes | url=https://stooq.pl/ | checked_on=2026-12-21 | access_state=needs_owner_test | cost=unknown | fallback=manual reference price`
Not independently re-verified this session beyond the spec's note; Stooq has no clearly published API terms
page suitable for automated personal use — per `docs/05_INTEGRATIONS.md`, do not scrape or rely on an
undocumented feed; treat as unverified and keep the manual fallback as primary for GPW until a licensed
alternative is confirmed.

## 9. NBP — FX reference rates
`provider=NBP | feature=FX tables A/B, gold price | url=https://api.nbp.pl/ | checked_on=2026-12-21 | access_state=verified_public | cost=free | fallback=none needed`

Verified facts: public REST API confirmed current, JSON/XML format, **HTTPS required since 2026-08-01 (HTTP
no longer supported)** — update any integration code accordingly. Table A (average rates) history from
2002-01-02, gold price history from 2013-01-02; a single query range is capped at 93 days; querying a date
with no published table returns `404`. No published rate-limit beyond the 93-day range cap.

## 10. Open-Meteo — Weather module (G2)
`provider=Open-Meteo | feature=forecast + air quality (EU/US AQI) | url=https://open-meteo.com/en/terms, https://open-meteo.com/en/docs/air-quality-api | checked_on=2026-12-21 | access_state=verified_public | cost=free (non-commercial) | fallback=none needed`

Verified facts: Free/non-commercial tier confirmed current limits: **600 calls/min, 5,000/hour, 10,000/day,
300,000/month**, CC-BY 4.0 attribution required, must be strictly non-commercial (no ads/subscriptions on the
consuming product — a private single-user dashboard qualifies as "personal home automation" per their own
examples). Air Quality API confirmed current: `/v1/air-quality`, European AQI + 5 sub-indices, US AQI + 6
sub-indices, PM10/PM2.5/CO/NO2/SO2/O3/pollen/UV, hourly resolution, up to 7-day forecast / past_days up to 92,
CAMS European domain resolution ~11km from Oct 2023 onward, global domain from Aug 2022. Attribution to CAMS
+ Open-Meteo is mandatory in the UI (footer/about), not just internal docs.

### 10b. GIOŚ — measured air quality (promoted to G2 by ADR-0004)
`provider=GIOŚ | feature=measured PM2.5/PM10 + Polish AQ index | url=https://powietrze.gios.gov.pl/pjp/content/api | checked_on=2026-12-22 | access_state=verified_public + live-read verified | cost=free | fallback=Open-Meteo/CAMS model`

Official v1 endpoints and live responses were verified for Poznań station `WpPoznDabrow` (ID 944):
automatic hourly PM10 sensor 6085, PM2.5 sensor 20176, and the official Polish station index. The
pre-2025 endpoint family is retired; only `/pjp-api/v1/rest/...` is used. Current measurements are
preliminary and may be corrected after GIOŚ verification. The UI must identify the station and never
present CAMS model output as a measured value. Limits published by GIOŚ: current-data/index services
1500 requests/min; metadata/archival services can be as low as 2 requests/min.

## 11. Hosting — Vercel Hobby + Supabase Free
`provider=Vercel | feature=hosting+cron | url=https://vercel.com/docs/cron-jobs/usage-and-pricing | checked_on=2026-12-21 | access_state=verified_public`
`provider=Supabase | feature=Postgres+Auth | url=https://supabase.com/pricing | checked_on=2026-12-21 | access_state=verified_public`

Verified facts:
- **Vercel Hobby cron jobs are limited to once per day**, with only hour-level timing precision (fires
  sometime within the scheduled UTC hour, not the scheduled minute) — this **contradicts** the architecture
  doc's "15 min cron dispatcher" default on Hobby. Decision needed at G1: either (a) move the 15-minute
  dispatcher logic into **Supabase Cron/pg_cron + pg_net** (already listed as an architecture option) and use
  Vercel cron only for a once-daily catch-all, or (b) accept daily-only sync cadence on Vercel Hobby for any
  job that can't run via Supabase's own scheduler. Recorded as an open decision for G1, not resolved here.
- **Supabase Free**: confirmed current limits — unlimited API requests, 50,000 MAU, **500 MB database**,
  shared CPU/500 MB RAM, 5 GB egress, 1 GB file storage, community support only, **free projects pause after
  1 week of inactivity**, limit of 2 active free projects. No automated backups on Free (matches architecture
  doc). This confirms the "monitor >80% of DB size" operational rule is necessary from day one given the
  500 MB ceiling.

## Cross-cutting budget conclusion for G0
No paid service has been activated. Primary monthly-cost risk items, in order of likelihood of exceeding the
PLN 50/month ceiling: (1) a bank-data provider priced above the Lunch Flow individual tier if the Platform
API requires its custom/"developers" pricing, (2) Twelve Data needing a paid tier to cover GPW/European
instruments, (3) any Supabase/Vercel paid upgrade if the 500 MB DB or daily-cron limits are hit in practice.
All three require an explicit owner approval + recorded actual price before enabling, per `AGENTS.md`.

## G0 acceptance status
- All provider unknowns above are explicitly marked (`verified_public` / `needs_owner_test` / `blocked`).
- No paid activation occurred; no credentials were requested or stored.
- Compatible pinned stack recorded in `docs/adr/0002-pinned-stack-versions.md` (to be re-verified at G1 start).
- Outstanding before G1 can be considered fully informed (does **not** block starting G1, since G1 is pure
  foundation/auth/shell work with no live provider calls): owner should privately test Garmin key issuance,
  decide between Lunch Flow vs Enable Banking (or defer entirely to CSV-first for G6), and skim the Strava
  API Policy if Strava is ever reconsidered.
