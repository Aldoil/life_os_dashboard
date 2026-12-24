# Planner — P0 + P1

Google Calendar and iCloud are read-only; user selects private calendars. No Apple Reminders or Apple Health. Local tasks/goals/reminders independent of calendars. External calendars must not be duplicated if Google account is merely displayed in Apple Calendar; connect actual source, not display app. No employer data copied without explicit permission.

| Screen | Functionality |
|---|---|
| Today | All-day events, timed agenda, today/overdue tasks, top 3 priorities, next workout, local goals |
| Calendar | Day/week/month, source filters, color per calendar, local sport items and races; click event read-only detail |
| Tasks | Create/edit/complete/delete, due date/time, priority, optional goal, filters today/week/overdue/completed |
| Goals | Day/week/month/quarter/year, manual checkbox or numeric target, parent hierarchy, metric links |
| Habits (P1) | Daily/weekly habit targets and logging |
| Weekly Review (P1) | Completed tasks, goal progress, training and upcoming agenda, manual notes |

## Calendar sync
Google read-only scope, consent mode and expiration verified. iCloud CalDAV TLS, app-specific password stored server-only; no write requests. Respect cancellation/deletion; incremental sync cursor or bounded re-fetch with explicit reconciliation only in authoritative window. Expand recurring series within display window (e.g. past 90d to next 180d) using recurrence IDs, overrides, EXDATE/RDATE, provider behavior; avoid duplicating recurrence. All-day end exclusive, original event timezone retained; DST tests. Dedup identical calendar source events by canonical ID, candidate cross-source duplicates only with review (title/start/end can collide). Local training/race events are computed projections with links, not cloned rows.

## Tasks/goals/reminders
Task statuses todo/in-progress/done/archived; completion timestamp required for done. Due date local, optional precise due time. Goals linked to metrics through allowlisted keys (`sport.running.distance_m`, `sport.training.duration_sec`, `planner.tasks.completed`, `finance.selected_savings_balance_pln`); period filters and source coverage. Progress numeric actual/target with no artificial cap for displayed number; visual bar cap 100%. Manual progress allowed, missing data not zero. Goal cycles rejected. P0 reminders visible while app is open, due list on return; optional push P1 only with verified iPad permission and honest delivery limitations.

## Acceptance
Two private source calendars + local training visible once; event cancel/reschedule, repeating event exception and DST tested. Create/complete task, change priority, goals update from approved metrics. Reauth warning does not erase existing events. External event mutation not possible. Overdue tasks and all-day dates correct in PL/EN.

## Rzeczy do zrobienie / Things to do (owner-requested early slice, 2026-12-23)
Built ahead of G5 on the owner's explicit request (roadmap order G4 Training Plan → G5 Planner is unchanged for the rest of the module).
Local list only; no external calendars. Table `todo_items` (owner RLS + restrictive AAL2).
- Fields (all optional; at least a title, description or place is required): title, description, people ("z kim", up to 10 names), category,
  place, due date. Status `todo`/`done`; `completed_at` is server-set and required for done (DB check). Done items are never auto-deleted.
- Without a date an item never appears on a calendar (calendar view comes with G5; items are projected by `due_date`).
- Category and people feed the filters (case-insensitive, distinct lists from existing items). Edit, complete/un-complete, delete with confirm.
- Separate from the G5 `tasks` table (priority/goal/reminders); merge or link when G5 is built.
- API: `POST /api/v1/planner/todos`, `PATCH|DELETE /api/v1/planner/todos/:id` (owner guard, same-origin, zod validation).
- Demo mode `?demo=1`: synthetic, read-only, labeled.


## Status (2026-12-24)
Today view, read-only Sport entries (activities, races) in the calendar, to-do priority and `in_progress` status are implemented. Goals (period, hierarchy, checkbox/numeric, metric links except finance) are implemented. Not yet: planned workouts (G4), finance-linked goals, weekly review, external calendars.
