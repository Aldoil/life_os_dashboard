-- Sleep window (fall asleep / wake up) and the sparse Body Battery samples of a local day, so the
-- app can show Body Battery "after waking" and "before going to sleep" for people who sleep past
-- midnight. Garmin returns only a handful of samples per day (about 6), so the whole list is tiny.
-- Nullable: unknown stays NULL. The earlier body_battery_start/end columns are superseded by this
-- approach and are no longer written; they are kept to avoid a destructive migration.
alter table public.health_daily
  add column if not exists sleep_start_at timestamptz,
  add column if not exists sleep_end_at timestamptz,
  add column if not exists body_battery_samples jsonb
    check (body_battery_samples is null or jsonb_typeof(body_battery_samples) = 'array');
