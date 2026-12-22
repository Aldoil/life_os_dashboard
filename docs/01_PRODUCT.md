# Product requirements (PRD)

## Vision and fixed decisions
One private place for monitoring, planning and cross-module insights. User: single person with iPad, iPhone, Mac; Garmin Fenix 7 Pro; Strava Premium; Erste Bank Polska (assumed Polish entity), Revolut and PKO BP; Google and iCloud calendars; AI-generated weekly plans pasted manually; XTB investment portfolio. Max PLN 50/month incremental recurring cost, no purchase without owner approval. PLN reporting, Europe/Warsaw, Monday week, metric units, Poznan default, all configurable. PL/EN UI, premium dark; Workspace and Ambient. Apple Health, Apple Reminders, embedded AI, payment initiation, automated trading, multi-user sharing, budgeting/subscription management, external calendar writes, native app are excluded from v1.

## Priority
P0 required for v1 if provider access is verified; P1 later v1 enhancement; P2 future. A blocked P0 provider may use a labeled fallback only with owner approval; never quietly mark as completed. Release is allowed with unavailable optional metrics visibly marked.

## Routes / user journeys
| Route | Purpose | Priority |
|---|---|---|
| / | Overview: daily briefing, agenda, current training, health, spending, watchlist, weather | P0 |
| /ambient | Read-only large clock + selected tiles, privacy on | P0 |
| /sport | Week, planned/actual, recovery, annual metrics | P0 |
| /sport/activities, /sport/activities/[id] | History and details | P0 |
| /sport/plan | Manual plan, JSON import, export context, match activities | P0 |
| /sport/performance, /sport/recovery, /sport/analytics, /sport/races | Trends, comparison, starts | P0 |
| /planner, /planner/calendar, /planner/tasks, /planner/goals | Agenda, calendars, tasks, goals | P0 |
| /planner/habits, /planner/review | Habits, weekly review | P1 |
| /finance, /finance/transactions, /finance/spending, /finance/cash-flow, /finance/accounts, /finance/savings | Read-only banking plus local categories | P0 |
| /markets, /markets/watchlist, /markets/portfolio, /markets/instruments/[id] | Prices, watchlist, holdings and chart | P0 |
| /markets/news | Relevant public news links | P1 |
| /weather | Current, hourly, daily, AQI, outdoor conditions | P0 |
| /settings | Preferences, widgets, integrations, data export/deletion | P0 |

## Functional scope
- User opens overview in under 2s on a normal connection (target, measure on iPad), sees last successful sync and per-widget availability. Drilldown preserves date range. No need to fetch upstream on screen load.
- User views sport week and year, imports weekly plan, tracks planned vs actual, adds race and countdown, exports selected Garmin training data to external AI manually. Multi-sport taxonomy supports running, cycling, swimming, strength, walking, hiking, other.
- User sees selected personal calendars in one view, marks local tasks complete, creates measurable or manual goals, sees today's/weekly priorities and reminders. Reminders in-app initially, push optional after verified permission/delivery.
- User monitors transactions, daily/monthly category breakdown, income/expense, transfers, savings and balances, edits local categorization. CSV fallback and duplicate review. No budgets/financial projections.
- User monitors chosen market instruments and real portfolio, imports broker history or enters trades manually, sees value and return with currency handling. No orders.
- User selects cities, sees forecast/AQI and contextual weather on outdoor workouts. No severe-weather guarantee.
- User configures tile visibility/order, language, privacy, sync, data export. Default Ambient hides balances, sensitive health and calendar titles; explicit opt-in per tile.

## Cross-module rules
A planned workout is represented once in sport and projected into planner; a race is a planner item, not duplicated. Weather is matched to the planned start time/city (no forecast shown outside range). Goal metrics read approved domain aggregates. Overview reads domain summaries; no new truth tables for duplicated metrics. Briefing is deterministic rule-based, not medical/financial advice. No employer calendars or corporate information without explicit authorization; private data only.

## Definition of done
All P0 gates accepted, real integrations tested privately or fallback explicitly accepted, no fake live data, PL/EN complete, date/time and money tests pass, actual iPad Safari and installed PWA smoke tests pass, backup restore tested, privacy mode and RLS verified, no recurring charge above limit. See roadmap.
