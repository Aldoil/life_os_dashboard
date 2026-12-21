# Overview & Ambient

P0. Default dashboard tiles: date and last sync; next workout (today, target type/duration); weekly completed/planned time; next race countdown; last sleep and resting HR; next calendar events + daily tasks; month expenses + cash flow (masked in Ambient); watchlist selected 3–5 tickers; current weather + AQI. Use domain summary APIs; each independently handles unavailable data. No composite wellness score.

## Workspace
Header: local date, time range selector (module-dependent), sync status, locale toggle, Ambient, Quick Add. Weekly bar chart completed vs planned (separate series, not stacked if overlapping); days M–Sun; click opens training plan. Agenda ordered by start time; all-day separate. Goals progress and quick completion. Weather for next outdoor training if in forecast range. Each card shows source and as-of; no stale data presented as live. Finance tiles default exact only in Workspace. Widget visibility/order/size configurable. Default overview fits first 2–3 rows on landscape iPad with remaining scroll.

## Ambient
Clock/date, city, temperature/AQI, next workout, weekly progress, next event masked, race countdown, 2–4 owner-selected KPIs. Large text, no edit controls, no popups containing private content. Privacy defaults on; clear exit button, keyboard Escape, optional dim at local night. Wake lock best effort and feature detection; if unavailable give instructions to adjust iPad Auto-Lock only if appropriate. On resume refresh local summaries, no upstream burst. No promise of true always-on under lock or OS suspension.

## Briefing / weekly review
Rule-based facts only: latest sleep and observed date, upcoming workout, agenda count, goal completion, current month expenses, change vs same elapsed days last month (if coverage), weather. No medical judgments, no financial recommendations, no AI calls. P1 weekly review aggregates completed workouts, goals, tasks, expenses and upcoming week. Missing sources skipped with explicit status.

## Acceptance
Synthetic all-data view, one failed provider, no data, stale data and auth expiry all tested. Clicking tile opens correct route/date filter. Privacy masks exact amounts/titles and sensitive health on Ambient, including accessibility text. Widget preferences persist by mode and language. Real iPad landscape/portrait/installed PWA tested by owner.
