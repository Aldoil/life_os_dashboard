-- G2: owner-selectable weather location.
-- Coordinates are explicit preferences, never a background/live tracking log.
alter table public.owner_profile
  add column if not exists weather_location_source text not null default 'manual'
    check (weather_location_source in ('manual', 'geolocation')),
  add column if not exists weather_location_label text not null default 'Poznań',
  add column if not exists weather_latitude numeric(9, 6) not null default 52.406400
    check (weather_latitude between -90 and 90),
  add column if not exists weather_longitude numeric(9, 6) not null default 16.925200
    check (weather_longitude between -180 and 180),
  add column if not exists weather_timezone text not null default 'Europe/Warsaw',
  add column if not exists weather_country_code text
    check (
      weather_country_code is null
      or weather_country_code ~ '^[A-Z]{2}$'
    );

comment on column public.owner_profile.weather_location_source is
  'manual city search or one-shot browser geolocation; never continuous tracking';
comment on column public.owner_profile.weather_latitude is
  'Saved weather latitude, decimal degrees (WGS84)';
comment on column public.owner_profile.weather_longitude is
  'Saved weather longitude, decimal degrees (WGS84)';
