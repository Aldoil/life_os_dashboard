# Implementation roadmap — one gate at a time

Dependencies: G0 before G1, G1 before any module, G2 before module polish. G3–G7 can be delivered separately; G8 consumes accepted modules; G9 final. All gates include migration/tests where relevant, lint/typecheck/build, relevant E2E, documentation status and owner review. No fake production data. Estimate in relative complexity only (S/M/L), not delivery promises.

| Gate | Deliverables | Acceptance / stop condition | Size |
|---|---|---|---|
| G0 Discovery | Provider capability matrix, current docs, cost/terms, exact API shapes, account test instructions, ADRs | All provider unknowns explicitly marked; real read verified privately where available or owner-approved fallback; no paid activation; decide compatible pinned stack | M |
| G1 Foundation | Next app, private Git, PL/EN routing, Supabase local migrations, auth/MFA/RLS, tokens, shell, CI, fixtures | Unauthorized/second-user denied; both locales; build/test; no secrets; demo isolated | L |
| G2 Dashboard + Weather | Workspace, Ambient, widgets, Open-Meteo/AQ, settings basics, PWA shell | Responsive tablet smoke, privacy, missing/stale/demo states, forecast and AQ source, wake lock best-effort | L |
| G3 Garmin Sport | Adapter, backfill, activities, annual/week metrics, recovery, races | Real data read if authorized; compare counts/durations; dedup and null tests; no Strava dependency | L |
| G4 Training Plan | Week CRUD, `.json` upload or paste, validated preview/versioned commit, matches, context export, planner projection; PDF display-only | Invalid/duplicate JSON rejected, plan version safe, ambiguous match review, Garmin-only export, no duplicate projections; no PDF parsing or automatic AI calls | M |
| G5 Planner | Google + iCloud reads, tasks/goals/reminders | Calendar recurrence/cancellation and DST, local tasks/goals, no external writes, no employer data without permission | L |
| G6 Finance | Bank adapter(s), CSV fallback, accounts, transaction categories, transfers, summaries | 3 bank availability or explicit fallback, cost <=50 PLN total, reconciliation and multi-currency/dedup tests | L |
| G7 Markets | Watchlist, quotes/charts, portfolio ledger and XTB import | Exact instrument IDs, quote delay, quote/basis missing states, holdings reconciliation, FIFO/FX tests | L |
| G8 Integration | Rule-based briefing, goal links, weather/workout, weekly review P1, dashboard polish | No duplicate records, correct cross-module dates/coverage, all P0 metrics visible, no AI calls | M |
| G9 Release | Secure deploy, backup/restore, iPad PWA actual device, limits, monitoring, documentation | Owner accepts all P0/fallbacks, confirms cost, tests pass, actual device verified, recovery runbook, no known critical issues | L |

Development visibility rule: G1 may expose a clearly labelled local preview without sign-in only when
`NODE_ENV=development` and `LIFE_OS_LOCAL_PREVIEW=true`. It must contain no live data or enabled
integrations and must be impossible to enable in production/test builds. This does not relax G1's
auth/RLS architecture or G9's requirement to verify login, MFA, RLS and sessions on the deployed app.

## Gate checklist / status template
For each gate: objective; dependencies; affected files; explicit scope; migration/rollback; tests; current status (not started/in progress/blocked/accepted); evidence (command, result, date); real-account/device evidence supplied by owner, sanitized; blockers; decisions/ADR; next gate. Do not mark accepted on mock data alone for live provider requirements. Commit separately per meaningful change. Stop for owner review.

## Initial backlog P1
Drag/drop grid, habit tracking, weekly review, public market news/earnings, price alerts, optional push reminders, richer sport splits and PRs, GIOS measurements, portfolio TWR if historical data complete. Only after P0 or explicit reprioritization. Strava optional after terms review. Excluded v1: Apple Health/Reminders, native app, automatic AI, bank writes, trading, budget management, external calendar writes, multi-user access.
