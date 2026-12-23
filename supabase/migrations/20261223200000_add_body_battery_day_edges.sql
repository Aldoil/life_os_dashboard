-- Body Battery at the first and last sample of a local day, plus charged/drained totals,
-- from GET /wellness-service/wellness/bodyBattery/reports/daily (official Garmin Personal API).
-- Only the two edge samples are stored, not the intraday curve. Nullable: unknown stays NULL.
alter table public.health_daily
  add column if not exists body_battery_start integer check (body_battery_start is null or body_battery_start between 0 and 100),
  add column if not exists body_battery_start_at timestamptz,
  add column if not exists body_battery_end integer check (body_battery_end is null or body_battery_end between 0 and 100),
  add column if not exists body_battery_end_at timestamptz,
  add column if not exists body_battery_charged integer check (body_battery_charged is null or body_battery_charged >= 0),
  add column if not exists body_battery_drained integer check (body_battery_drained is null or body_battery_drained >= 0);
