-- Daily steps from the Garmin daily summary (movement.steps: value, goal, distanceInMeters).
-- Nullable: unknown/not worn stays NULL, never 0. RLS already applies at table level.
alter table public.health_daily
  add column if not exists steps integer check (steps is null or steps >= 0),
  add column if not exists step_goal integer check (step_goal is null or step_goal > 0),
  add column if not exists step_distance_m integer check (step_distance_m is null or step_distance_m >= 0);
