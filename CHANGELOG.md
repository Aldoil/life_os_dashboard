# Changelog

All notable decisions and deliverables per gate are recorded here, newest first. See
`docs/08_ROADMAP.md` for gate scope and `docs/IMPLEMENTATION_STATUS.md` for current status/blockers.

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
