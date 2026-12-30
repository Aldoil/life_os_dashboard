-- Watchlist: add the "watching" (currently watching) status between "want" and "watched".
-- Score and watch date remain allowed only for "watched" (existing constraints unchanged).
alter table public.planner_watch_items drop constraint if exists planner_watch_items_status_check;
alter table public.planner_watch_items
  add constraint planner_watch_items_status_check check (status in ('want', 'watching', 'watched'));
