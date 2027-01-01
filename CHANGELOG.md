# Changelog

All notable decisions and deliverables per gate are recorded here, newest first. See
`docs/08_ROADMAP.md` for gate scope and `docs/IMPLEMENTATION_STATUS.md` for current status/blockers.

## [Languages] 2027-01-01 — New module "Języki" (branch g7-languages)
- Sidebar entry "Języki". Owner adds languages (e.g. English); each has tabs: **Losowanie** (random 10 words, known / not known), **Baza słówek**, **Czasy i gramatyka**, **Inne notatki**.
- Practice: spaced-repetition light (Leitner boxes). "Known" moves a word up a box (drawn less often), "not known" sends it to box 0 (drawn most often); new words are drawn often, recently answered words are cooled down for 30 min; weighted sampling without replacement, optional reverse direction, keyboard shortcuts. Answers are saved per word (`box`, `seen_count`, `known_count`, `last_seen_at`); mastered % is null when there are no words.
- Word bank: manual add/edit/delete, search, and import from pasted text or files (.txt/.csv/.tsv/.md/.json; separators tab, `;`, `|`, dash, `=`, `:`, `,`; CSV quotes; optional example column; Anki text export; JSON) with a preview, skipped lines with reasons and duplicate detection (server-side too, idempotent). PDF text can be pasted; no PDF parser (no new dependency).
- Migration `20270101100000_add_study_languages.sql` (`study_languages`, `study_words`, `study_notes`; RLS owner + AAL2). API under `/api/v1/languages/**` (owner/same-origin guard, zod). Demo mode `?demo=1` (synthetic English data, read-only, labeled). PL/EN keys.
- Tests: unit (SRS weights/draw/answers, importer formats), e2e (demo list, practice flow, vocab), console guard covers the new routes.

## [Sport] 2027-01-01 — Older years were hidden after New Year
- Cause: the live reader loaded activities only from Jan 1 of *last* year (`today.year - 1`), so after the turn of the year 2025 was never loaded even though it was imported. It now reads all synced history (from `EARLIEST_SYNC_DATE`, paged), so the analytics period selector lists every year with data.

## [Sport] 2027-01-01 — Analytics period: last 12 months or a chosen year
- Analytics has a period selector at the top: "Last 12 months" (default, rolling, current month plus the 11 before) or any calendar year that has data. The heatmap, monthly bars (per sport), highlights and per-sport stats all follow the chosen period; the selection is kept in `?period=` (also when switching sport). Fixes the empty view right after New Year.
- Demo data now starts at the beginning of last year so year-boundary views are never empty; the e2e date fragility at the turn of the year is fixed (calendar test no longer counts today's pressed day cell).

## [Sport] 2027-01-01 — Edit races
- A race can be edited (title, sport, date, place, distance, target, and the swim/bike/run legs with targets) from the pencil button next to each race on the Races view; it opens a dialog pre-filled with the saved values. API: `PATCH /api/v1/sport/races?id=` (owner check, same validation as create, full replace; 404 when not found). No migration.

## [Planner] 2026-12-30 — Routine description
- A routine has an optional long description (up to 4000 chars, line breaks kept), e.g. the steps and products of a skin-care routine: one routine with a title, details in the description. Shown under the routine in the list and as a collapsible "Details" in today's checklist and the Today card. Migration `20261230230000_add_routine_notes.sql`.

## [Watchlist] 2026-12-30 — "Watching now" status
- Statuses are now to watch / watching now / watched (filter chips, badge on the card, "Start watching" button; watching titles sort first). Score and watch date still only exist for watched titles and are cleared when going back. Migration `20261230220000_add_watching_status.sql`.

## [Planner] 2026-12-30 — Daily routine
- New tab `/planner/routine`: routines with a title, optional time and weekdays (presets: every day / Mon-Fri / weekend, or any custom days). A routine repeats by rule, computed on read - nothing is pre-generated, so it replicates every matching day indefinitely; editing the days changes future occurrences only. Completions are stored per local date (idempotent PUT, no future dates, 120-day lookback).
- Views: today's checklist, a Monday-first week table (tick today and past days), archive/restore, delete with confirmation. Today view shows a "Routine today" card. Demo mode is labeled and read-only.
- Migration `20261230210000_add_planner_routines.sql` (owner RLS + AAL2, owner-consistency trigger on completions). API: `POST /api/v1/planner/routines`, `PATCH|DELETE .../:id`, `PUT .../:id/checkins`.
- Not built: routines in the calendar grid, per-routine streaks, reminders per routine. Authenticated live writes not verified through an MFA session.

## [Watchlist] 2026-12-30 — Movies and series to watch
- New sidebar entry "Do obejrzenia / Watchlist" (right under Recipes), `/watchlist`: list with statuses to-watch / watched, type and title filters, private 1-10 rating (only after watching), watch date, notes, manual add, duplicate protection per TMDB title. Demo mode is labeled and read-only.
- Title suggestions (title, production year, cover) from TMDB: server-only adapter `src/lib/tmdb/search.ts` (`GET /3/search/multi`, Bearer read-access token, verified against developer.themoviedb.org), owner-triggered only, 6 s timeout, safe errors; only the typed query leaves the app. Disabled until `TMDB_READ_ACCESS_TOKEN` is set (manual add still works). Only the TMDB id and the poster *path* are stored; the cover loads from TMDB's CDN in the browser (no referrer) and is never copied. TMDB attribution is shown in the UI.
- Migration `20261230200000_add_planner_watchlist.sql` (owner RLS + AAL2). API: `POST /api/v1/planner/watchlist`, `PATCH|DELETE .../:id`, `POST .../search`.
- Not verified: live TMDB calls (needs your token) and authenticated writes via an MFA session.

## [Planner] 2026-12-24 — Habits, weekly review, reminders, recurrence, drag & drop
- Console fix: next-intl INVALID_KEY (dots in goal metric message keys) on every page -> `metricMessageKey`; new Playwright guard fails on any console error/warning on all planner pages (PL+EN). The guard also caught a prod-only hydration error #418 on Places (d3 SVG path floats differ between Node and the browser): the world map and Intl country names now render client-side only.
- Habits (`/planner/habits`): daily or N-per-week cadence, idempotent check-ins (PUT, no future dates, 400-day lookback), streaks, last-14-day strip, archive. Habit data never leaves the app.
- Weekly review (`/planner/review`): week navigation, completed to-dos, habit hit-rate, goal progress, note per week (PUT upsert).
- Reminders (`/planner/reminders`): in-app only (no push); due banner polls every 60 s while the tab is visible and on focus; done / snooze 10 min, 1 h, tomorrow; Today card.
- To-dos: recurrence (daily/weekly/monthly; next occurrence is spawned server-side on completion, status-guarded so double clicks cannot duplicate; past dates skipped, month ends clamped), editable duration (5-1440 min) used for the calendar block, drag a to-do to another day/time in week and month calendar (15-min snap, mouse only).
- Places: 1-5 star rating. Photos NOT built (needs a storage decision).
- Migration `20261224200000_add_habits_reminders_recurrence.sql` (new tables with RLS + AAL2, new columns and checks).

## [Planner] 2026-12-24 — Goals
- New tab `/planner/goals`: goals per day / week (Monday) / month / quarter / year, parent hierarchy (cycles rejected by a DB trigger and in the UI),
  checkbox goals (status done) and numeric goals with manual progress or an allowlisted metric: `sport.running.distance_m`, `sport.training.duration_sec`,
  `planner.tasks.completed`. `finance.selected_savings_balance_pln` is NOT offered (no finance module yet).
- Progress is computed on read, never stored; unknown is not zero (Sport read failure / no Sport data / unset manual value show a reason); the displayed
  number is uncapped, the bar caps at 100%. Targets are stored in base units (m, s, count) and converted in the UI.
- To-dos can link to a goal (`todo_items.goal_id`, set null on goal delete); Today shows active goals of the current period.
- API: `POST /api/v1/planner/goals`, `PATCH|DELETE /api/v1/planner/goals/:id` (owner check, zod, RLS + AAL2). Migration `20261224190000_add_planner_goals.sql`.
- Not built: goal progress from finance, weekly review, reminders.

## [Planner] 2026-12-24 — Today view, Sport in the calendar, to-do priority + "in progress"
- Today view (`/planner`, first tab): agenda (all-day + timed, from to-dos and Sport), Top 3 priorities (rule: priority, then in progress, then deadline),
  open items due today/overdue with inline done / start / pause, and Sport summary (next race, last workout). The to-do list moved to `/planner/todo`.
  Spec items not built: local goals (no goals module yet). Planned workouts do not exist yet (G4 Training Plan) - the UI says so.
- Calendar: recorded Sport activities (timed, local time) and races (all-day) as read-only entries (dashed border, link to Sport details), source filter
  chips (to-dos / workouts / races); `CalendarEvent.source` + `href` remain the extension point for external calendars.
- To-dos: priority (low / normal / high), status `in_progress`, status tab "W trakcie", priority filter, sort by deadline or priority.
  Migration `20261224180000_add_todo_priority_and_in_progress.sql` (column + check constraints; `done <=> completed_at` unchanged).

## [G3 fix] 2026-12-24 — Body Battery chart was empty
- Cause: the sleep window and Body Battery samples are only fetched by sync after migration 20261223210000, and the scheduled sync re-reads just
  yesterday + today, so history stayed empty (no code defect in the chart: with the real data 11 start / 6 end points are found).
- `POST /api/internal/sync` accepts an optional `{ "backfillDays": 1..28, "sources": [...] }` (same bearer secret) for a manual backfill
  (default sleep + bodyBattery; ignores quiet hours; never widens confirmed coverage). The owner's local DB was backfilled with it (28 days).
- The card now explains an empty state ("no stored samples, run the sync" / "no measurements near waking or bedtime") instead of blank axes.
- Limitation: Garmin returned a sleep window for only 11 of the last 29 days, so other days have no after-sleep / before-sleep value (shown as missing).

## [G3] 2026-12-23 — Body Battery day edges + activities calendar
- Recovery: Body Battery card shows the first and last sample of each day (white/orange dots, 28 days, hover with
  sample times and charged/drained). Source: `GET /wellness-service/wellness/bodyBattery/reports/daily` (official spec;
  owner test: 29-day span OK, 60-day HTTP 400 → 28-day chunks; samples are sparse, ~6/day). Only the two edge samples
  and totals are stored (migration 20261223200000, applied to hosted Supabase with owner consent); a single sample
  yields a start only. New `bodyBattery` sync source, included in the 30-min fast tier.
- Activities: List / Calendar toggle (`?mode=calendar&month=YYYY-MM`). Monday-first month grid with one emoji per sport,
  day total time + km, hover tooltip and click-to-pin day details linking to the activity.

- Matching of owner-typed labels now ignores case AND diacritics everywhere (people, categories, places, cities, cuisines, styles, tags, ingredients,
  search, country names): "Wlochy" = "Włochy", "Poznan" = "Poznań". Variants group into one category, shown with the accented spelling (`src/lib/text.ts`).

## [Planner] 2026-12-24 — Planner sections: Calendar + Places (owner-requested, early slice of G5)
- Planner now has three sections (tabs): To do, Calendar, Places. To-dos got an optional time of day (`due_time`, only with a date).
- Calendar (`/planner/calendar`): week grid (time slots, all-day row, overlap lanes) and month view; dated to-dos appear automatically, a time puts
  them in the matching slot (default 1 h block, not stored), undated ones never appear. `CalendarEvent.source` is the extension point for external calendars.
  External calendars (Google/iCloud, read-only) are NOT connected: they need owner OAuth setup and stay a separate stage (shown as such in the UI).
- Places (`/planner/places`): countries (offline world map from `world-atlas`, selected countries filled blue (to visit) or green (visited); typed country suggestions; click to pick),
  cities, restaurants, attractions. Restaurants/cities/attractions use a zoomable OpenStreetMap map (Leaflet, CSS pins, dark-tinted tiles) with filters above
  (status, country, city, cuisine, style, text) that drive both map and list. Place search uses OSM Nominatim only on explicit Search (policy: no search-as-you-type,
  >= 1.1 s gap, identifying User-Agent); manual entry/coordinates always possible.
- Places form: "Pick on map" (click or drag a pin; lat/lng fill automatically) for venues missing from OSM search.
- New dependencies (owner-approved): leaflet 1.9.4, d3-geo 3.1.1, topojson-client 3.1.0, world-atlas 2.0.2 (+ type packages, dev).
- Fixed: optional link fields in the recipe create schema could not be omitted (regression test added).
- Migration 20261224000000 (`todo_items.due_time`, `places`, RLS + AAL2) applied to hosted Supabase with owner consent.

## [Recipes] 2026-12-23 — Cookbook (owner-requested, own module under Weather)
- New `/recipes` page + `recipes` table (RLS + AAL2). Fields: title, link, hotlinked image address (no copy stored), meal type
  (breakfast, lunch, soup, dinner, dessert, snack, drink, baking, other), tags, ingredient lines, instructions, notes,
  servings, total minutes, rating, favorite, planned date, last cooked. Filters: meal type, tag, search, max time, favorites,
  planned. 7-day shopping list from planned recipes (identical lines merged, quantities not summed).
- Link import (owner decision): `POST /api/v1/recipes/import` fetches only the one pasted page and reads public
  schema.org Recipe JSON-LD / OpenGraph; returns a draft, nothing is saved. SSRF guard (public IPs only, ports 80/443,
  3 re-validated redirects, 8 s, 2 MB, HTML only), manual entry always possible. No crawling, no login.
- Migration 20261223230000 applied to hosted Supabase with owner consent.

## [Planner] 2026-12-23 — Things to do (owner-requested, ahead of G5)
- New `/planner` "Rzeczy do zrobienia": title, description, with whom, category, place, date (all optional; one of title/description/place
  required), done status kept (not deleted), edit/delete, status/category/person filters, overdue highlight, labeled read-only demo.
  Migration 20261223220000 (`todo_items`, RLS + AAL2) applied to hosted Supabase with owner consent. Calendar projection is left for G5.

## [G3] 2026-12-23 — Body Battery after waking / before sleep
- Replaced "first/last sample of the Garmin day" (odd for people who sleep after midnight) with wake-up and
  pre-sleep values: day D starts at the wake-up of D's sleep and ends at the fall-asleep time of the sleep recorded for D+1
  (`bodyBatteryEdges`, pure + tested). Garmin returns only ~6 samples/day, so the nearest sample within ±3 h is used and
  its time is shown; none in the window = unknown (no interpolation). Today shows the latest sample, marked as ongoing.
- Stored (migration 20261223210000, applied with owner consent): `sleep_start_at`, `sleep_end_at` (from the sleep summary
  epoch-ms timestamps) and `body_battery_samples` (jsonb, ~6 pairs/day). Earlier `body_battery_start/end*` columns are
  no longer written (kept, no destructive migration).

## [G3] 2026-12-23 — Scheduled Garmin refresh (cost-controlled)
- `POST /api/internal/sync` (bearer `SYNC_DISPATCH_SECRET`, service-role client, owner id from env) now runs a tiered
  refresh meant to be called every 30 min: fast tier 07:00–22:59 Warsaw = activities + daily summaries (steps, body
  battery, stress) + HRV; slow tier only at fixed slots = sleep (07/09/12h) and VO2max (21h); quiet hours skipped.
  Window is yesterday+today. Unchanged rows are not rewritten (compare-before-upsert, falls back to writing on lookup
  failure). Per-run cap of 20 upstream requests; rate-limit/budget errors abort the run and back off (429: 120 min,
  other errors: 60 min; `reauth` never auto-retries). No scheduler is configured yet (needs owner hosting decision).

## [G3] 2026-12-22 — Race legs (triathlon)
- Races can be any discipline; multisport races take per-discipline goals (swim/bike/run distance + target time)
  with Sprint/Olympic/70.3/Ironman presets. Migration 20261222223000 (`races.legs jsonb`) applied to hosted Supabase
  with owner consent. Multisport is labelled "Triathlon / multisport".

## [G3] 2026-12-22 — Daily steps
- Garmin daily summary `movement.steps` (value/goal/distanceInMeters, verified structure-only) stored in
  `health_daily` (migration 20261222210000, applied to hosted Supabase with owner consent); Steps card on Sport overview
  and a Steps widget on the home dashboard. 0 steps = unknown (null). Intraday step curve is not available via the API.

## [G3] 2026-12-22 — Zwift path decided, Strava not integrated
- Read the Strava API Policy (7-day cache, no analytics/aggregation/AI); decided Zwift comes via Garmin Connect.
- Sport kinds: snowboard/ski/soccer/etc. merged and translated, per-sport stats with switcher, month-over-month
  comparison, boating added.

## [G3] 2026-12-22 — Interactive Sport charts
- Hover/focus/touch tooltips on line charts, bar charts and the year heatmap; sleep bars are stacked (deep/REM/light)
  with a legend and per-phase tooltip; trends now keep calendar gaps (missing days are gaps, not skipped).

## [G3] 2026-12-22 — Live Garmin sync for Sport
- Added server-only Garmin Personal API adapter, sync + races routes, sync panel, race form, live/empty/error states;
  removed charts Garmin cannot supply (splits, curves). Migration for sport tables applied to hosted Supabase.
- Validation: lint, typecheck, 95 unit tests, build, 20 Playwright passed. Live sync not yet run by the owner.

## [G3] 2026-12-22 — Live Garmin sync for Sport
- Added server-only Garmin Personal API adapter, sync + races routes, sync panel, race form, live/empty/error states;
  removed charts Garmin cannot supply (splits, curves). Migration for sport tables applied to hosted Supabase.
- Validation: lint, typecheck, 95 unit tests, build, 20 Playwright passed. Live sync not yet run by the owner.

## [UI] 2026-12-22 — Glass template applied app-wide
- Sport's look is now the mandatory app template: translucent tokens, gradient backdrop, frosted cards,
  floating icon sidebar, shared `GlassCard`/`BigNumber`/`PageHero`. Recorded in `AGENTS.md`, the Cursor
  rule and `docs/06_DESIGN_SYSTEM.md`.

## [G3, partial] 2026-12-22 — Sport module UI and calculation layer
- Added Sport views (overview, activities with HR/pace/elevation chart, splits and zones, recovery,
  analytics with year heatmap, races) in a glass style; PL/EN keys; SVG charts without new dependencies.
- Added pure, tested calculation layer and a data-source seam. No Garmin adapter yet: the page shows a
  "not connected" state, plus an isolated, labeled demo mode with synthetic data.
- Blocked on owner: Garmin Personal API key and field/history verification before the live adapter.

## [G2] 2026-12-22 — Weather location moved to the weather page
- City search, "use my location" and "restore Poznań" now live in a collapsible picker at the top of
  `/weather` (`WeatherLocationPicker`); removed from Settings. Added a specific message when Supabase's
  email rate limit blocks a password reset, plus `scripts/set-owner-password.mjs` for a mail-free reset.
- Validation: lint, typecheck, 61 unit tests, build and 15 Playwright tests passed (2 skipped).

## [G1] 2026-12-22 — Complete owner auth recovery
- Added public PL/EN forgot-password pages, generic reset responses and an official Supabase SSR
  token-hash/PKCE callback with strict same-origin redirect validation; both the recommended TokenHash
  template and Supabase's default direct `?code=` recovery redirect are supported.
- Added a short-lived recovery-only cookie, owner-ID check, strong new-password validation, global
  sign-out after update and mandatory password + TOTP login afterward.
- Added confirmation/recovery status messages and fixed the setup checker so it masks the owner email.
- Documented exact Supabase Site URL, Redirect URLs, TokenHash email templates, SMTP and Vercel steps.
- Hardened local Supabase defaults to 12-character letter+digit passwords and secure password changes.

## [G2] 2026-12-22 — Dashboard workspace, Ambient, Open-Meteo weather (in progress)
- Added a compact modelled road-conditions card (ADR-0006) using Open-Meteo ECMWF surface temperature,
  precipitation type, precipitation, snowfall and gusts; missing road data cannot fail normal weather.
- Documented G4's canonical training-plan workflow: `.json` upload or paste, validated preview,
  versioned atomic commit and a copyable external-AI prompt. PDF remains display-only.
- Added configurable weather location (ADR-0005): manual Open-Meteo city search, explicit one-shot
  browser geolocation, Poznań reset and owner-scoped Supabase persistence.
- Dashboard, Weather and Ambient now use the saved location; local preview persists only in the browser
  and does not write anonymously to hosted Supabase.
- Replaced the fixed Poznań GIOŚ station with nearest-station discovery: current PM measurements within
  50 km, visible station distance, and labelled CAMS fallback when no qualifying measurement exists.
- Added protected weather-location settings API, database migration, PL/EN UI, unit tests for validation,
  geocoding and station selection, plus Playwright coverage for search/persistence/geolocation.
- Redesigned dashboard/weather for visual hierarchy: compact weather hero, emoji conditions, SVG
  temperature/precipitation charts, 7-day cards, and one compact “coming modules” strip.
- Promoted GIOŚ measured air quality to G2 (ADR-0004): official Polish index plus hourly PM2.5/PM10
  from verified Poznań Dąbrowskiego station; CAMS remains a labelled fallback.
- Open-Meteo forecast + CAMS air-quality adapter (`src/lib/integrations/open-meteo/`), `GET /api/v1/weather`.
- Workspace overview grid: live weather widget + explicit unavailable tiles for G3–G7 modules.
- Weather detail page (current, hourly, daily, AQI model) with required attributions.
- Ambient mode: clock, weather summary, privacy banner, wake-lock best-effort.
- Settings basics (read-only): Poznań, Europe/Warsaw, Monday, metric; `manifest.webmanifest` PWA shell.
- Playwright: weather API/page tests; `LIFE_OS_E2E_PREVIEW` allows preview during `next start` e2e only.

## [G1] 2026-12-22 — Local UI preview and operational build plan
- Migrated hosted-project configuration from Supabase's deprecated legacy `anon` / `service_role`
  environment names to current `publishable` / `secret` keys, with prefix validation and updated tests/CI.
- Recorded that the owner manually created a private Supabase Free project; no credentials entered Git/chat.
- Added `LIFE_OS_LOCAL_PREVIEW=true`: an explicit login bypass limited in code to
  `NODE_ENV=development`, with a permanent PL/EN warning and no sign-out action.
- Production and test builds continue to enforce the existing owner/MFA gate even if the flag is set.
- Added regression tests for the environment boundary.
- Added `docs/BUILD_PLAN.md`, a single followable checklist for G1–G9 including owner inputs,
  secret-handling rules and pending decisions; linked it from `README.md`.
- Documented the local-preview exception in `docs/08_ROADMAP.md`; it does not relax production auth/RLS.
- Added ADR-0003: owner-approved deferral of hosted Supabase provisioning, first TOTP enrollment and final
  live auth/RLS validation to G9; G2–G8 remain synthetic/local-preview only until then.

## [G1] 2026-12-21 — Foundation: Next.js app, PL/EN routing, auth+MFA+RLS, shell, CI, fixtures
- Scaffolded the real Next.js 16 / React 19 / TypeScript strict app at the repo root (pinned versions,
  `docs/adr/0002-*` updated with what actually got installed vs. the G0 prediction).
- PL/EN routing via `next-intl`, canonical `/[locale]/...`, root redirect to default locale.
- Supabase local project (`supabase/`): migration creating `owner_profile` + `integration_connections`
  with RLS (owner-scoped + AAL2-restrictive policies), `seed.sql` with two synthetic local auth users
  (owner + a second "intruder" user for the RLS test).
- Two-step password + mandatory TOTP MFA sign-in (server actions + `useActionState`), single-owner
  enforcement independent of Supabase's own auth check (`requireOwnerSession`), edge-layer unauthenticated
  redirect (`src/proxy.ts`, Next 16's middleware→proxy rename).
- App shell with nav for every P0 route from `docs/01_PRODUCT.md`, each a labelled not-yet-built placeholder
  (no fake data).
- `src/lib/dates.ts` (Warsaw/DST, Monday week start) and `src/lib/money.ts` (integer-minor-unit arithmetic)
  foundational utilities with unit tests.
- Test setup: Vitest (unit, 29 tests passing), a real RLS/MFA integration test written against Supabase's
  documented API (not yet executed against a live instance — see blockers), Playwright e2e smoke suite for
  unauthenticated flows (6 tests passing against a real `next start` server).
- `.github/workflows/ci.yml`: lint/typecheck/unit/build/e2e job + a separate Supabase-start/RLS-integration
  job (never yet run on GitHub Actions — added, not verified).
- Real, run-and-observed results: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`
  all pass locally (Node 24.24.0). `supabase start` could not complete reliably in this sandbox (Docker under
  Rosetta 2) — RLS integration tests are written but unexecuted; flagged clearly in
  `docs/IMPLEMENTATION_STATUS.md`, not claimed as passing.
- Found and fixed three real bugs via the tests above before they shipped: an unsafe `isValidIsoDate`
  implementation, non-RFC-4122 placeholder UUIDs in the fixtures/env example, and a `"use server"` file
  illegally re-exporting plain objects.
- Stopped for owner review before G2, per `AGENTS.md`.

## [G0] 2026-12-21 — Discovery and technical baseline
- Flattened the delivered `LIFE_OS_Cursor_Spec_v1/` package to the repository root (`.cursor/rules/`,
  `AGENTS.md`, `README.md`, `START_CURSOR.md`, `docs/`) per the project's own setup instructions. See
  `docs/adr/0001-repo-layout.md`.
- Added `.gitignore` ahead of the G1 app scaffold.
- Added `docs/G0_DISCOVERY.md`: provider-by-provider capability matrix with live-verified official-docs
  evidence for Garmin, Strava, Lunch Flow, Enable Banking, Google Calendar, iCloud CalDAV, XTB, Twelve Data,
  Stooq, NBP, Open-Meteo, Vercel, and Supabase, each with `access_state`, cost, limits, and fallback.
- Added `docs/adr/0002-pinned-stack-versions.md`: current npm-registry versions for the full
  architecture-doc stack and current Node.js LTS lines, to be re-verified immediately before scaffolding.
- Updated `docs/IMPLEMENTATION_STATUS.md` with G0 evidence summary, blockers, and owner manual-step list.
- No application code, cloud provisioning, payments, or live credentials were created or used.
- Material finding for owner attention: Lunch Flow's affordable tier may only sync to destination apps
  (not expose a raw API), and Twelve Data's free tier likely doesn't cover GPW/European instruments —
  both affect G6/G7 design and are flagged as `needs_owner_test` rather than resolved.
- Stopped for owner review before G1, per `AGENTS.md`.
