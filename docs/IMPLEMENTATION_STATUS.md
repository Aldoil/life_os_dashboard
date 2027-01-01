# Implementation status

## G0 — Discovery and technical baseline
Status: **In progress, ready for owner review.** No application code, no cloud provisioning, no payments, no
live credentials.

Objective: provider capability matrix, current docs verification, cost/terms check, pinned stack decision.
Dependencies: none (first gate). Affected files this gate: repository layout flattened per the project's own
`README.md` instructions (see `docs/adr/0001-repo-layout.md`); new `docs/adr/0002-pinned-stack-versions.md`;
new `docs/G0_DISCOVERY.md` (full provider-by-provider evidence); this file.

What was verified (live fetch of official docs/pricing pages on 2026-12-21, see `docs/G0_DISCOVERY.md` for
full evidence and URLs):
- **Garmin Personal API**: auth flow (API key → ≤24h OAuth token, no refresh token) and terms confirmed.
  Exact Swagger endpoint catalog not re-fetched this session (timed out) — pending before G3.
- **Strava**: current API Agreement confirmed free-but-revocable; detailed caching/derived-analytics rules
  live in the separate API Policy doc, not yet read — Strava stays disabled by default as already decided.
- **Banking (Lunch Flow / Enable Banking)**: both exist and list the owner's banks, but a material gap was
  found — Lunch Flow's affordable $2.92/mo tier appears to be a destination-sync product (Lunch
  Money/YNAB/Google Sheets), while its documented REST "Platform API" may sit behind a separate, unpriced
  "developers & teams" tier. This changes the candidate G6 design (possible Google Sheets relay) and needs an
  owner account test to resolve.
- **Google Calendar**: current REST API/resources confirmed, read-only scopes exist.
- **iCloud CalDAV**: app-specific-password mechanism confirmed; CalDAV protocol behavior (discovery, sync
  token, read-only enforcement) is not covered by Apple's support docs and needs an empirical owner test.
- **XTB**: API discontinuation (2025-03-14) reconfirmed from XTB's own help center; manual ledger fallback
  stands as the only path for G7.
- **Twelve Data**: free Basic tier confirmed (8 credits/min, 800/day, 3 markets only); GPW/European UCITS
  likely require a paid tier — pricing has risen since the original spec note ($29/mo figure is now the
  lowest paid tier's price at a smaller credit allowance; current "Grow" entry tier is $79/mo). Needs an
  owner test of exactly which required symbols resolve on Basic.
- **NBP**: API confirmed current; **HTTPS-only since 2026-08-01** (HTTP deprecated) — must use HTTPS
  endpoints from day one.
- **Open-Meteo**: forecast + air-quality terms and fields reconfirmed current (600/min, 5k/hr, 10k/day,
  300k/month free tier; CC-BY 4.0 attribution required).
- **Hosting**: Vercel Hobby cron confirmed **once-per-day only** with hour-level precision — this conflicts
  with the architecture doc's assumed 15-minute dispatcher on Hobby; decision deferred to G1 (likely: drive
  frequent sync via Supabase Cron/pg_cron+pg_net, use Vercel cron only for a daily catch-all job). Supabase
  Free limits (500 MB DB, 2 active projects, pause after 1 week idle, no automated backups) reconfirmed.
- **Stack versions**: current npm registry versions recorded for the full architecture-doc stack list, and
  current Node.js LTS lines identified (Node 24 recommended; Node 26 newly Active LTS as of ~Oct 2026) — see
  `docs/adr/0002-pinned-stack-versions.md`. Not yet installed; re-verify immediately before `pnpm create
  next-app` in G1.

Blockers / owner manual steps before those specific modules are built (does not block starting G1):
1. **Garmin**: generate a Personal API key privately, do one real read (activities, sleep, HRV/RHR/stress/
   Body Battery), record sanitized field presence and whether 2-year backfill is actually retrievable.
   Re-fetch the Swagger doc (it timed out in this session).
2. **Banking**: decide Lunch Flow vs Enable Banking vs CSV-first, and specifically clarify with Lunch Flow
   support whether the Individual tier exposes the raw Platform API or only destination-app sync, before
   any purchase. Confirm Revolut Poland coverage. No purchase without explicit approval and a recorded total
   PLN-equivalent cost.
3. **Google Calendar**: register an OAuth client in Google Cloud Console privately; note whether the app is
   left in "Testing" publishing status (time-limited refresh tokens) or needs verification.
4. **iCloud**: generate an app-specific password privately; test CalDAV discovery/read-only/recurrence
   behavior against the owner's real calendars.
5. **Twelve Data**: test the exact required symbol list (AFRM, AAPL, AMZN, NVDA, AMD, AVGO, TSM, US
   benchmarks, GPW indices, UCITS ISIN/MIC, gold/silver) against the free Basic plan to see which resolve.
6. **Strava**: read the separate Strava API Policy document in full before ever reconsidering enabling it
   (out of scope for v1 regardless).
7. Confirm current actual Vercel/Supabase project region and quota numbers from the owner's own dashboard
   once projects exist (G1), since public pricing pages can change.

Decisions recorded as ADRs this gate:
- `docs/adr/0001-repo-layout.md` — flattened the delivered spec package to the repository root per the
  project's own setup instructions.
- `docs/adr/0002-pinned-stack-versions.md` — recorded current npm registry versions for the whole
  architecture-doc stack and the current Node.js LTS lines, to be re-verified at the moment G1 scaffolds the
  app.

No fake/live data was used or claimed. No tests were run this gate (no app code exists yet — G1 introduces
the first `pnpm lint`/`typecheck`/`test`/`build` scripts).

**Next gate proposed: G1 Foundation.** Scope per `docs/08_ROADMAP.md`: scaffold the Next.js app (pinned
versions above), private Git hygiene, PL/EN routing via `next-intl`, Supabase local migrations, auth with
MFA/RLS enforcing the single owner, encrypted token storage shape (no real integration calls yet), app
shell/navigation, CI (lint/typecheck/test/build), and synthetic fixtures. No live provider calls in G1 —
adapters created later gates stay disabled/stubbed. **Stopping here for owner review and approval before
starting G1**, per `AGENTS.md` and `START_CURSOR.md`.

## G1 — Foundation
Status: **In progress, ready for owner review.** Real, buildable Next.js app exists now (not just
documentation). No real provider credentials, no live sync, no deployment.

Objective (docs/08_ROADMAP.md): Next app, private Git, PL/EN routing, Supabase local migrations,
auth/MFA/RLS, tokens, shell, CI, fixtures.

### What was built
- **App scaffold**: `create-next-app@16.5.3` (TypeScript strict, Tailwind v4 via Turbopack loader, ESLint),
  merged into the repo root (not a subfolder). Pinned versions re-resolved from `docs/adr/0002-*` at
  scaffold time; see that ADR's "Resolved at G1 scaffold time" section for what actually got installed vs.
  the G0 prediction (notably TypeScript 5.9.3, not 7.x; Node 24.24.0 via a manual install, not Homebrew).
- **PL/EN routing**: `next-intl` with `localePrefix: "always"`, `defaultLocale: "pl"`, canonical
  `/[locale]/...` routes, root `/` redirecting to the default locale (`src/i18n/*`, `messages/{pl,en}.json`).
- **Auth + MFA**: Supabase email/password + **mandatory TOTP MFA** (`supabase/config.jsonc`: `enable_signup:
  false`, `mfa.totp.enroll_enabled/verify_enabled: true`). Sign-in is a two-step server action
  (`src/features/auth/actions.ts`): password → AAL1, then TOTP code → AAL2, implemented with React 19
  `useActionState` (`src/features/auth/components/SignInForm.tsx`). Every protected route calls
  `requireOwnerSession()` (`src/lib/auth/session.ts`), which independently re-checks AAL2 **and** that the
  session's user id matches the single provisioned `OWNER_USER_ID` — any other authenticated user (including
  one that completes MFA) is denied, not silently scoped. `src/proxy.ts` (Next 16's renamed middleware
  convention) additionally redirects unauthenticated requests to `/login` at the edge as defense-in-depth.
- **RLS + migrations**: `supabase/migrations/20261221220000_init_owner_and_connections.sql` creates
  `owner_profile` and `integration_connections` (the adapter-health shape from `docs/02_ARCHITECTURE.md`),
  both RLS-enabled with a permissive owner-scoped policy **and** a restrictive AAL2-required policy (the
  pattern from Supabase's own MFA guide). `supabase/seed.sql` creates two synthetic local-only auth users
  (owner + a second "intruder" user) for the RLS test.
- **Tokens**: `integration_connections.encrypted_credentials` is a `bytea` column; no encryption/decryption
  code exists yet (no adapter needs it until G3+) — intentionally out of scope here, not forgotten.
- **Shell**: locale-aware sidebar nav (`src/components/dashboard/AppShell.tsx`) covering every P0 route from
  `docs/01_PRODUCT.md` (overview, ambient, sport, planner, finance, markets, weather, settings), each
  rendering a labelled "not built yet, see gate X" placeholder (`src/components/states/GatePlaceholder.tsx`)
  — no fake data anywhere. An explicit `LIFE_OS_LOCAL_PREVIEW=true` mode allows the owner to inspect this
  shell without logging in, but only under `NODE_ENV=development`; it shows a permanent PL/EN warning,
  contains no live integrations and remains impossible to enable in production/test builds.
- **CI**: `.github/workflows/ci.yml`, two jobs — `app` (lint, typecheck, unit tests, build, Playwright e2e
  smoke) and `database` (supabase CLI, `supabase start`, RLS integration tests via `pnpm test:integration`).
- **Fixtures**: `supabase/seed.sql` synthetic users only; no module-level fixture data yet (none of G2+'s
  domains exist).
- **Hosted project setup (2026-12-22)**: owner manually created a private Supabase Free project. Application
  env access was migrated to Supabase's current `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` /
  `SUPABASE_SECRET_KEY` model (including prefix validation, tests and CI placeholders). The project is not
  linked and migrations have not yet been applied; no key or project credential entered Git or chat.

### What was actually run, with real results (2026-12-21)
- `pnpm lint` — **pass**, zero issues.
- `pnpm typecheck` (`tsc --noEmit`) — **pass**, zero errors.
- `pnpm build` (`next build`) — **pass**, all 11 routes compile (`/[locale]`, `/[locale]/{ambient,sport,
  planner,finance,markets,weather,settings,login}`, `/api/v1/health`, `/api/internal/sync`).
- `pnpm test` (Vitest, unit) — **34/34 pass**: `src/lib/dates.ts` (Warsaw/DST, Monday week start, strict ISO
  date validation), `src/lib/money.ts` (integer minor-unit arithmetic, currency-mismatch rejection, no
  floating-point drift; Polish display as `1 234,56 zł`), `src/lib/crypto.ts` (constant-time compare), `src/lib/env.ts` (fails closed on
  missing/malformed env vars, incl. a non-RFC UUID `OWNER_USER_ID` and a too-short encryption key),
  `src/features/auth/schemas.ts` (Zod validation), and the local-preview environment boundary (enabled
  explicitly in development only; denied in production/test). Two real bugs were caught and fixed by these tests before
  they shipped: `isValidIsoDate` trusted `date-fns/parseISO`'s overflow behaviour instead of validating
  explicitly (fixed to round-trip through `Date.UTC`), and the placeholder owner/intruder UUIDs
  (`...0001`/`...0002`) were **not valid RFC 4122 UUIDs** per Zod's strict validator and were regenerated.
- `pnpm test:e2e` (Playwright, Chromium, against `next start`) — **6/6 pass**: root `/` redirects straight to
  `/pl/login`; a protected route (`/pl`) redirects to login instead of rendering (proves the edge auth gate
  works even when Supabase itself is unreachable — `supabase-js` returns a null user rather than throwing on
  network failure); the login page renders correctly in both PL and EN; submitting wrong credentials shows
  the translated error instead of crashing; `/api/v1/health` responds unauthenticated. One real bug was
  caught here too: `src/features/auth/actions.ts` initially re-exported `initialSignInState`/
  `initialMfaState` plain objects from a `"use server"` file, which Next.js rejects at build/runtime
  ("`use server` file can only export async functions") — moved those constants to `schemas.ts`.
- `pnpm exec playwright install --with-deps chromium` — done, browser cached locally.
- Revalidation after adding local preview (2026-12-22): `pnpm lint`, `pnpm typecheck`, `pnpm test`
  (**34/34**) and `pnpm build` all pass. A live `next dev` smoke check with
  `LIFE_OS_LOCAL_PREVIEW=true` returned **HTTP 200** for `/pl` and rendered the permanent Polish warning.

### What was NOT verified, and why
- **`supabase start` (local Postgres + GoTrue + full stack) could not be completed reliably in this sandbox.**
  Docker is present and images pulled successfully, but the stack repeatedly went `unhealthy` across every
  service (including Postgres itself after ~30 min) and `supabase start` eventually failed with
  `HealthCheckTimeoutError` with internal containers reporting connection-refused on their own loopback
  ports. This sandbox's Docker Desktop runs under Rosetta 2 (the whole toolchain here is x86_64 on arm64
  hardware — see `docs/adr/0002-*`), which is the suspected cause; it is not a problem with the migration
  SQL itself (unverifiable claim — see below).
- Consequently, **the RLS/migration integration test (`tests/integration/rls.test.ts`) has not been executed
  against a real database.** It type-checks and the file loads/skips cleanly via `describe.skipIf` when
  `SUPABASE_URL`/`SUPABASE_ANON_KEY` are unset (confirmed), but its actual assertions (owner reads own row,
  second user reads zero rows, anonymous reads zero rows, same for `integration_connections`) are unverified
  until it runs against a live instance. The `.github/workflows/ci.yml` `database` job is written to do this
  on a normal (non-Rosetta) Linux runner, but **has not yet been observed to pass** — it has never run (no
  push to GitHub yet from this gate). **Action for the owner**: run `supabase start && pnpm test:integration`
  locally (should work fine on a normal arm64/x64 machine or once pushed in CI) and report back pass/fail.
- The `.github/workflows/ci.yml` workflow itself is new and has never executed on GitHub Actions.
- MFA enrollment/challenge/verify code (`tests/integration/rls.test.ts`'s `enrollAndReachAal2` helper) is
  written against Supabase's documented `auth.mfa.{enroll,challenge,verify}` API and the `otpauth` library,
  but has likewise never actually run against live GoTrue.
- The config comment in `supabase/config.jsonc` ("Multi-factor-authentication is available to Supabase Pro
  plan") was not fully resolved — confirmed TOTP MFA is a standard, plan-independent feature per Supabase's
  own public docs for local/self-hosted use, but whether a *hosted* Supabase Cloud project needs a paid plan
  for it was not checked against the owner's actual (not-yet-created) cloud project dashboard.
- Manual device testing (real iPad/iPhone/Mac, per `docs/07_SECURITY_TESTING.md`'s "Manual" test row) was not
  done — no deployment exists yet; this is expected to land at G9, not G1.
- The dev-machine's Rosetta/x86_64 toolchain situation is noted as an observation, not fixed — see ADR-0002.

### Environment setup notes for continuing this gate (or re-running verification)
- Repo now has `.nvmrc` (24.24.0) and `package.json engines.node`. The sandbox's system `node`/`npm` on
  `PATH` is x86_64 Node 25.5.0 (outside the supported range for `vitest`/`jsdom` in this stack) — a separate
  Node 24.24.0 was installed to `~/.local/node24` and used for everything above instead.
- `supabase` CLI 3.7.0 and Docker 29.6.2 are installed in this sandbox.
- A throwaway `.env.local` with well-formed-but-fake Supabase values was used to prove the build/e2e smoke
  tests work without a live backend; it is git-ignored and must be replaced with real local values (from
  `supabase status` after a successful `supabase start`) before testing real sign-in.

### Decisions recorded as ADRs this gate
- `docs/adr/0002-pinned-stack-versions.md` updated with a "Resolved at G1 scaffold time" section covering
  the Node/TypeScript/Tailwind/cacheComponents/middleware-to-proxy deviations from the G0 prediction, plus
  two additional dependencies (`@date-fns/tz`, `otpauth`) not foreseen in the original architecture doc.

### Owner auth recovery hardening (2026-12-22)

Added complete PL/EN password recovery: generic reset request, Supabase SSR `token_hash`/PKCE callback,
strict redirect allow-list, owner-ID verification, recovery-only cookie, strong matching password update,
global sign-out and mandatory password + TOTP login afterward. Confirmation and expired-link states are
visible. `docs/OWNER_LOGIN.md` now contains local/Vercel URLs, hosted email templates and SMTP guidance.

Live read-only setup check: the configured hosted Auth user exists, its e-mail is confirmed, the
`OWNER_USER_ID` profile exists and the publishable Auth API is reachable. E-mail and identifiers were
masked. `LIFE_OS_LOCAL_PREVIEW` is still `true` in the ignored local file and must be changed manually to
`false` to exercise the real gate; no secret file was read or modified by the agent.

Validation: `pnpm lint` pass; `pnpm typecheck` pass; `pnpm test` **61/61 pass** across 13 files;
`pnpm build` pass with `/auth/confirm`, localized forgot/update routes; `pnpm test:e2e`
**15 passed, 2 skipped**, including the recommended TokenHash callback and Supabase's default direct
`?code=` recovery redirect. The skipped cases are the existing proxy redirect tests under E2E preview.
Actual hosted reset-mail delivery remains a manual owner test after applying the documented TokenHash
template and Site/Redirect URLs in Supabase Dashboard.

**Next gate proposed: G2 Dashboard + Weather.** By explicit owner decision (ADR-0003), hosted Supabase
provisioning, first-owner TOTP enrollment and final live auth/RLS validation are deferred to G9. G2–G8 may
be reviewed through the development-only local preview with synthetic data; no live provider may be
connected in that mode. The `database` CI job should still be observed and fixed if needed now.
**Stopping here for owner review, per `AGENTS.md`.**

## G2 — Dashboard + Weather
Status: **In progress** on branch `g2-dashboard-weather` (2026-12-22).

Delivered so far: clean workspace weather hero + SVG charts; `/weather` detail; Ambient clock;
Open-Meteo forecast; configurable location via manual search or explicit one-shot browser geolocation;
owner-scoped location persistence; nearest current GIOŚ PM station within 50 km with station distance and
labelled CAMS fallback (ADR-0005); compact modelled road conditions from ECMWF/Open-Meteo, isolated from
the main forecast and explicitly not a road measurement (ADR-0006); PWA manifest. G4's future
training-plan import is now specified as `.json` upload/paste with preview and versioned atomic commit;
`docs/TRAINING_PLAN_IMPORT.md` contains the manual external-AI prompt and PDF is display-only.

After explicit owner confirmation, `supabase db push --remote --yes` applied
`20261222144500_add_weather_location_preferences.sql` successfully to the linked hosted production
project. The command reported exactly one applied migration and no seed or role changes.

Validation on 2026-12-22:
- `pnpm lint` — pass, zero issues.
- `pnpm typecheck` — pass, zero errors.
- `pnpm test` — **53/53 pass** across 12 files, including road schema, null fallback, timezone selection
  and every road-condition rule.
- `pnpm build` — pass, including both new weather/settings API routes.
- `pnpm test:e2e` — **9 passed, 2 skipped**; manual search/persistence/dashboard update, geolocation
  success and denied flows pass. The two auth redirect cases are intentionally skipped in E2E preview.
- `pnpm test:integration` — **7 skipped** because the local Supabase test environment variables/stack are
  not active; owner/intruder weather-preference RLS assertions were added but not claimed as executed.
- `supabase migration list --linked` — local and remote migration versions both include
  `20261222144500`.

Remaining for gate acceptance: widget layout persistence, iPad owner smoke, and owner review.

## G3 — Garmin Sport (live adapter built; awaiting first owner sync)
Status: **In progress — awaiting owner acceptance.** Done:
- UI (Overview, Activities, Recovery, Analytics, Races), pure calculation layer per `docs/modules/sport.md`, labeled
  demo mode (`?demo=1`, synthetic, never persisted).
- Server-only Garmin adapter (`src/lib/integrations/garmin/`): key→JWT minting, throttling, 3 attempts with
  bounded backoff, safe error codes, lenient mappers (0/unknown → null), range chunking (sleep 28d, others 90d),
  idempotent upserts (`owner_id,provider,external_id` / `local_date`), per-source partial writes, failed-source
  reporting, sync status in `integration_connections`.
- Routes: `POST /api/v1/sport/sync` (owner guard, ≤92-day window), `POST/DELETE /api/v1/sport/races`.
- UI: sync panel (last 14 days, or 24-month history in 90-day windows with progress), race add/delete, live/empty/error states.
- Migration `20261222170000_add_sport_tables.sql` (activities, health_daily, performance_metrics, races; owner RLS +
  restrictive AAL2) **applied to hosted Supabase on 2026-12-22 with owner consent**.
Adapted to Garmin limits (owner decision): no per-km splits, HR/pace curves or race predictor (need FIT/not exposed);
charts use available data only (zones, same-sport trends, weekly/monthly aggregates). History: activities from 2025-02, sleep from ~2026-06; gaps stay null.
Not verified: a real end-to-end sync (needs owner MFA session); `generic.sport` label for VO2max (generic accepted when
labelled running/empty); comparison with Garmin Connect; RLS integration test for new tables (needs local stack).
Evidence: lint, typecheck, 95 unit tests (18 new in `tests/unit/garmin-integration.test.ts` using synthetic payloads), build and
Playwright 20 passed / 2 skipped (one transient failure on the first run right after build; 3 consecutive reruns green).
Scheduled refresh (2026-12-23): `POST /api/internal/sync` runs a tiered plan (fast: activities/steps/body battery/HRV every
30 min 07–23h; slow: sleep 07/09/12h, VO2max 21h; quiet hours skipped), 2-day window, compare-before-upsert (unchanged
rows not written), 20-request cap per run, backoff after errors (429 → 120 min, other → 60 min, reauth → manual). Verified by 14
new unit tests (`tests/unit/garmin-schedule.test.ts`, synthetic); NOT verified against live Garmin/cron. Blocker: no
scheduler yet — owner must pick one (Vercel Cron / Supabase pg_cron / GitHub Actions) and set `SYNC_DISPATCH_SECRET`.
Body Battery day edges + activities calendar (2026-12-23): first/last Body Battery sample per day from the official daily report
endpoint (28-day chunks; migration 20261223200000 applied with owner consent), Recovery chart with hover; Activities List/Calendar
toggle with per-sport emojis. Evidence: typecheck, lint, 122 unit tests (new: mapBodyBatteryDay, calendar helpers), build,
Playwright 30 passed / 2 skipped, visual check of demo screenshots. NOT verified: a live sync writing the new columns (needs owner MFA session).
Body Battery re-based on sleep (2026-12-23): "after waking" / "before sleep" from sleep window + sparse samples (±3 h tolerance, no
interpolation; migration 20261223210000 applied with owner consent). Owner probe: samples are ~6/day with multi-hour gaps, so some days
will have no value — shown as missing. Evidence: typecheck, lint, 126 unit tests. NOT verified against a live sync writing the new columns.
Out of scope until G4: training plan/calendar, planned-vs-actual, AI export. Strava: API Policy read 2026-12-22 → not integrated (7-day cache, no analytics/aggregation); Zwift via Garmin Connect link (owner action, see G0_DISCOVERY §2).

## Planner sections — Calendar + Places (owner-requested early slice)

Tabs To do / Calendar / Places; to-do time; local calendar (week/month); places with world map and OSM map. Validation: typecheck, lint, 184 unit tests
(calendar layout, time validation, places filters/schemas, country mapping, Nominatim mapping/throttle), build, Playwright 42 passed / 2 skipped; visual check via screenshots.
Migration 20261224000000 applied to hosted Supabase (owner consent). Not verified: live create/edit on the real DB; real Nominatim searches (only synthetic mapping tested); tiles need internet.
Not built (by decision): external calendars (Google/iCloud read-only; needs owner OAuth config, G5), search-as-you-type suggestions (Nominatim policy forbids it).
Known limits: the 110m atlas omits many small countries (still selectable in the list); pins/tiles load from OSM servers (IP visible to OSM); no event drag/duration editing.

## Recipes — cookbook (owner-requested early slice)

`recipes` table, `/recipes` page (PL/EN, Glass), link importer (JSON-LD/OpenGraph of one pasted page, SSRF-guarded), shopping list, demo mode.
Validation: typecheck, lint, 165 unit tests (incl. parser, SSRF guard, redirect re-validation with mocked DNS/fetch), build, Playwright 38 passed / 2 skipped.
Migration 20261223230000 applied to hosted Supabase (owner consent). Not verified: live create/edit/delete and importing real sites
(only synthetic HTML tested; real pages may lack JSON-LD, then only title/photo or nothing is imported). Hotlinked images depend on the source site.
Known limits: DNS rebinding between lookup and connect is not fully excluded; ingredient quantities are free text (not summed).

## Planner — things to do (owner-requested early slice, branch g4-planner-todo)
Status: **built, awaiting owner acceptance.** Reprioritized by the owner ahead of G4/G5; recorded here, roadmap order otherwise unchanged.
Local `todo_items` list with create/edit/complete/delete, filters (status, category, person), place field, demo mode. Migration applied to
hosted Supabase with consent. Evidence (2026-12-23): typecheck, lint, 141 unit tests (15 new in `tests/unit/planner-todos.test.ts`), build,
Playwright 34 passed (3 new in `tests/e2e/planner.spec.ts`, demo mode). NOT verified: create/edit/complete/delete against the real database
with an owner MFA session (API routes and RLS only reviewed, no integration test); calendar view (needs G5).

## Planner — Today view, Sport in calendar, priority (owner-requested, branch g5-planner-next)
- Built: `/planner` Today view; `/planner/todo` list with priority + "in progress"; calendar shows Sport workouts and races read-only with detail links and source filter.
- Migration `20261224180000_add_todo_priority_and_in_progress.sql`: see CHANGELOG for hosted-apply status.
- Tests: 205 unit, 45 Playwright passed (2 skipped); typecheck, lint, build clean. Live DB writes were not exercised through an authenticated MFA session.
- Goals (this branch): see CHANGELOG; migration `20261224190000_add_planner_goals.sql` (hosted apply requires owner consent). Tests: 221 unit, 47 Playwright passed (2 skipped).
- Known limits: no planned workouts (G4); no finance-linked goals; external calendars (Google/iCloud) still need owner OAuth setup (separate stage).

## Planner — Habits, review, reminders, recurrence, DnD (owner-requested, branch g5-planner-next)
- Built: see CHANGELOG. Evidence: typecheck, lint, vitest and Playwright (incl. console guard) results recorded in the commit/PR; DnD verified in a real browser with a mocked PATCH (timed move to another day/time and move to all-day).
- Blockers/limits: migration `20261224200000` applies to hosted DB only after owner consent; authenticated live writes (habits, reminders, notes, recurrence spawn, DnD) not verified through an MFA session; reminders in-app only; DnD mouse-only; re-opening and re-completing a recurring item spawns another occurrence; places photos, finance goals, planned workouts (G4) not built.

## Watchlist — movies and series (owner-requested, branch g5-planner-next)
- Built: see CHANGELOG. Evidence: typecheck, lint, vitest (253) and Playwright (56 + watchlist specs, console guard incl. `/watchlist`).
- Manual setup: create a free TMDB account, copy the "API Read Access Token" into `TMDB_READ_ACCESS_TOKEN` (server env only). Hosted migration `20261230200000` applies only after owner consent.
- Limits: TMDB search/covers unverified live (no token in this environment); personal non-commercial use per TMDB terms; no episode tracking, no rewatch counts.

## Planner — Daily routine (owner-requested, branch g5-planner-next)
- Built: see CHANGELOG. Evidence: typecheck, lint, vitest (261), Playwright (58 passed, 2 skipped; console guard covers `/planner/routine`).
- Hosted migration `20261230210000` applies only after owner consent. Limits: no calendar integration, no streaks/reminders per routine; live writes unverified via MFA session.

## Languages — vocabulary, tenses, notes (owner-requested, branch g7-languages)
- Built: see CHANGELOG. Evidence: typecheck, lint, vitest (new SRS and importer suites), Playwright (languages specs + console guard on all language routes).
- Hosted migration `20270101100000` applies only after owner consent. Limits: no PDF parser (paste text instead); no TTS/pronunciation; live writes unverified via MFA session; weights are heuristic and tunable in `srs.ts`.

## G4–G9
Not started (except items noted above). See `docs/08_ROADMAP.md`.
