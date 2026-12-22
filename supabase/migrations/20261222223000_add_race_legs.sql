-- Per-discipline goals for multisport races (e.g. triathlon): JSON array of
-- { sport: 'swimming'|'cycling'|'running', distance_m: number|null, target_time_sec: number|null }.
-- Nullable; unknown stays NULL. RLS already applies at table level.
alter table public.races
  add column if not exists legs jsonb
  check (legs is null or (jsonb_typeof(legs) = 'array' and jsonb_array_length(legs) <= 7));
