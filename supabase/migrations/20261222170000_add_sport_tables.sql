-- G3: Sport module storage (Garmin Personal API import + local races).
-- Only mapped columns are stored: no raw provider payloads, no GPS, no profile PII.
-- Unknown values are NULL, never 0. All tables: owner-only RLS + restrictive AAL2.

-- ---------------------------------------------------------------------------
-- activities
-- ---------------------------------------------------------------------------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'garmin' check (provider in ('garmin', 'strava')),
  external_id text not null,
  sport_type text not null check (
    sport_type in (
      'running', 'trail_running', 'cycling', 'indoor_cycling', 'swimming',
      'strength', 'walking', 'hiking', 'multisport', 'other'
    )
  ),
  -- Original provider subtype is preserved (e.g. treadmill_running, soccer).
  source_type text,
  title text not null,
  start_at timestamptz not null,
  -- Local calendar date as recorded by the device (watch local time).
  local_date date not null,
  elapsed_sec integer check (elapsed_sec is null or elapsed_sec >= 0),
  moving_sec integer check (moving_sec is null or moving_sec >= 0),
  distance_m numeric check (distance_m is null or distance_m > 0),
  avg_hr integer check (avg_hr is null or avg_hr between 20 and 260),
  max_hr integer check (max_hr is null or max_hr between 20 and 260),
  elevation_gain_m numeric check (elevation_gain_m is null or elevation_gain_m >= 0),
  avg_power_w numeric check (avg_power_w is null or avg_power_w >= 0),
  norm_power_w numeric check (norm_power_w is null or norm_power_w >= 0),
  training_effect_aerobic numeric,
  training_effect_anaerobic numeric,
  training_load numeric,
  -- Seconds spent in HR zones 1..5; NULL when the device did not record them.
  zone_sec integer[] check (zone_sec is null or array_length(zone_sec, 1) = 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider, external_id)
);

create index if not exists activities_owner_date_idx
  on public.activities (owner_id, local_date desc);

-- ---------------------------------------------------------------------------
-- health_daily: one row per local date, columns filled by independent sources
-- (sleep, HRV, daily summary) so a failing endpoint never wipes other data.
-- ---------------------------------------------------------------------------
create table if not exists public.health_daily (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'garmin' check (provider in ('garmin')),
  -- Sleep is assigned to the local wake date.
  local_date date not null,
  sleep_sec integer check (sleep_sec is null or sleep_sec >= 0),
  sleep_score integer check (sleep_score is null or sleep_score between 0 and 100),
  deep_sec integer check (deep_sec is null or deep_sec >= 0),
  rem_sec integer check (rem_sec is null or rem_sec >= 0),
  light_sec integer check (light_sec is null or light_sec >= 0),
  awake_sec integer check (awake_sec is null or awake_sec >= 0),
  hrv_ms integer check (hrv_ms is null or hrv_ms >= 0),
  hrv_baseline_low integer,
  hrv_baseline_high integer,
  hrv_status text,
  resting_hr integer check (resting_hr is null or resting_hr between 20 and 200),
  avg_stress integer check (avg_stress is null or avg_stress between 0 and 100),
  body_battery_latest integer check (body_battery_latest is null or body_battery_latest between 0 and 100),
  body_battery_min integer check (body_battery_min is null or body_battery_min between 0 and 100),
  body_battery_max integer check (body_battery_max is null or body_battery_max between 0 and 100),
  -- Body Battery is time-specific: when the daily summary ended.
  body_battery_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider, local_date)
);

create index if not exists health_daily_owner_date_idx
  on public.health_daily (owner_id, local_date desc);

-- ---------------------------------------------------------------------------
-- performance_metrics: sport-specific measurements (VO2max).
-- ---------------------------------------------------------------------------
create table if not exists public.performance_metrics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'garmin' check (provider in ('garmin')),
  metric_type text not null check (metric_type in ('vo2max')),
  sport_type text not null check (sport_type in ('running', 'cycling')),
  local_date date not null,
  value numeric not null check (value > 0),
  unit text not null default 'ml/kg/min',
  created_at timestamptz not null default now(),
  unique (owner_id, provider, metric_type, sport_type, local_date)
);

create index if not exists performance_metrics_owner_idx
  on public.performance_metrics (owner_id, metric_type, sport_type, local_date desc);

-- ---------------------------------------------------------------------------
-- races: owner-managed locally (Garmin does not expose races).
-- ---------------------------------------------------------------------------
create table if not exists public.races (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  sport_type text not null default 'running' check (
    sport_type in (
      'running', 'trail_running', 'cycling', 'indoor_cycling', 'swimming',
      'strength', 'walking', 'hiking', 'multisport', 'other'
    )
  ),
  race_date date not null,
  location text check (location is null or char_length(location) <= 120),
  distance_m numeric check (distance_m is null or distance_m > 0),
  target_time_sec integer check (target_time_sec is null or target_time_sec > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists races_owner_date_idx
  on public.races (owner_id, race_date);

-- ---------------------------------------------------------------------------
-- updated_at triggers (function created in the G1 migration)
-- ---------------------------------------------------------------------------
create trigger activities_set_updated_at
  before update on public.activities
  for each row execute function public.set_updated_at();
create trigger health_daily_set_updated_at
  before update on public.health_daily
  for each row execute function public.set_updated_at();
create trigger races_set_updated_at
  before update on public.races
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: owner only + restrictive AAL2 on every table.
-- ---------------------------------------------------------------------------
alter table public.activities enable row level security;
alter table public.health_daily enable row level security;
alter table public.performance_metrics enable row level security;
alter table public.races enable row level security;

create policy "activities_owner_access" on public.activities
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "activities_requires_aal2" on public.activities
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy "health_daily_owner_access" on public.health_daily
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "health_daily_requires_aal2" on public.health_daily
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy "performance_metrics_owner_access" on public.performance_metrics
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "performance_metrics_requires_aal2" on public.performance_metrics
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy "races_owner_access" on public.races
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "races_requires_aal2" on public.races
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

comment on table public.activities is
  'Canonical completed activities (Garmin first). No raw payloads, GPS or profile data.';
comment on table public.health_daily is
  'Daily recovery metrics assigned to local date; unknown = NULL, never 0.';
