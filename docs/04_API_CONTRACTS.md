# Internal application API v1

These are our own planned routes, NOT upstream provider endpoints. Next.js server components may call services directly; client mutations use these handlers. Session + owner + MFA check; schema validation; CSRF/origin protection for state changes, no GET mutation. Standard response `{"data":...,"meta":{"asOf":"ISO timestamp","source":...,"status":"fresh|stale|missing|partial|demo","coverage":...}}`; error `{"error":{"code":"VALIDATION_ERROR","messageKey":"errors.validation","requestId":"...","retryAfterSeconds":null}}`. No upstream secrets or raw PII in errors. Use 400/401/403/404/409/422/429/503 appropriately. Paginated lists `cursor` opaque, `limit` default 50 max 100; date ranges inclusive start/exclusive end, max range enforced per route. Server validates timezone, currencies, user ownership. POST import preview is noncommittal; commit requires reviewed batch/version, idempotency key and atomic validation.

| Method / path (prefix /api/v1) | Input / output summary |
|---|---|
| GET /overview?date= | Domain summaries, briefing, status per tile |
| GET /sport/summary?from=&to= | totals by sport, planned/actual, recovery latest, coverage |
| GET /sport/activities, /sport/activities/:id | filters sport/from/to, details |
| GET /sport/metrics | types, date range, time series with nullable points |
| GET/POST /sport/plans | list / create versioned week |
| POST /sport/plans/import/preview, /commit | JSON schema validation, conflicts, atomic commit |
| PATCH /sport/workouts/:id | planned fields/version; preserve matches |
| POST/DELETE /sport/workouts/:id/matches | explicit activity link/unlink |
| GET /sport/context?window= | owner-selected Garmin-only fields, 7/28/90 day stats, export preview; no AI request |
| GET/POST /sport/races; PATCH/DELETE /sport/races/:id | CRUD local races |
| GET /planner/agenda?from=&to= | merged local/selected external events, source, all-day info |
| GET/POST /planner/tasks; PATCH/DELETE /planner/tasks/:id | task status, date, goal, priority |
| GET/POST /planner/goals; PATCH/DELETE /planner/goals/:id | hierarchical goals, computed progress |
| GET /planner/reminders; POST /planner/reminders/:id/ack | pending / dismiss in-app reminder |
| GET /finance/summary?from=&to= | income, expenses, transfers, coverage, balances |
| GET /finance/transactions | filters account/category/status/from/to/search |
| PATCH /finance/transactions/:id/category | local category override |
| GET/POST /finance/transfer-links; DELETE /finance/transfer-links/:id | candidates / explicit link / unlink |
| GET /finance/accounts; POST/PATCH /finance/manual-accounts | balances, manual accounts only |
| POST /finance/import/preview, /commit | CSV mapping, duplicate warnings, commit |
| GET/POST /finance/categories; GET/POST /finance/category-rules | categories, local rules |
| GET/POST /markets/watchlist; DELETE /markets/watchlist/:id | watchlist management |
| GET /markets/instruments/search; GET /markets/instruments/:id | canonical identity, quotes, metadata |
| GET /markets/instruments/:id/bars?interval=&from=&to= | OHLCV, adjusted/raw, data delay |
| GET /markets/portfolio?asOf= | positions, cost, P/L, currency, missing values |
| GET/POST /markets/portfolio/events; PATCH/DELETE /markets/portfolio/events/:id | local ledger changes, recalculate |
| POST /markets/import/preview, /commit | XTB mapping; invalid/duplicate rows; reviewed import |
| GET /weather?locationId= | forecast and AQI with provenance |
| GET/PATCH /settings/preferences; GET/PATCH /settings/widgets | language, units, layouts |
| GET /integrations; POST /integrations/:id/sync | health / bounded sync request (202 job id) |
| POST /integrations/:id/disconnect | revoke if supported, stop scheduler, ask retain/delete choice |
| GET /integrations/runs/:id | sanitized job status |
| POST /integrations/google/connect; GET /integrations/google/callback | OAuth with state/PKCE where supported, verified redirect |
| POST /settings/export; POST /settings/delete-data | protected owner/MFA; scoped export/delete, explicit confirmation |

Internal `POST /api/internal/sync/dispatch` uses server-only signed secret, timing-safe verification, replay window/nonces or unique job IDs, bounded due work. No user-provided account IDs trusted; scheduled connections loaded from DB. Never expose a public route allowing arbitrary URL fetch. Secrets managed in deployment env/Vault or private local setup; no client GET of secrets. Provider OAuth flow exact scopes and endpoints discovered before implementation.
