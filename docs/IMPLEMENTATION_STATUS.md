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

## G1–G9
Not started. See `docs/08_ROADMAP.md` for scope and acceptance criteria per gate.
