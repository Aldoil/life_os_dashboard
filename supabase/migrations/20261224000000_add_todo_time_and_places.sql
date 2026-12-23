-- Planner: optional time of day for dated to-dos (shown in the calendar time grid) and a "places" list.

alter table public.todo_items
  add column if not exists due_time time without time zone;
alter table public.todo_items
  add constraint todo_items_time_needs_date check (due_time is null or due_date is not null);

-- Places to visit: countries, cities, restaurants, attractions. Everything except kind/name/status is optional.
-- Coordinates come from OpenStreetMap Nominatim (owner-triggered search) or manual entry; unknown stays NULL.
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('country', 'city', 'restaurant', 'attraction')),
  name text not null check (char_length(name) between 1 and 160),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  city text check (city is null or char_length(city) between 1 and 120),
  address text check (address is null or char_length(address) between 1 and 300),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  cuisine text check (cuisine is null or char_length(cuisine) between 1 and 60),
  venue_style text check (venue_style is null or char_length(venue_style) between 1 and 60),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'want' check (status in ('want', 'visited')),
  visited_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint places_coords_together check ((lat is null) = (lng is null)),
  constraint places_country_needs_code check (kind <> 'country' or country_code is not null)
);

create unique index if not exists places_owner_country_uidx
  on public.places (owner_id, country_code) where kind = 'country';
create index if not exists places_owner_kind_idx on public.places (owner_id, kind, status);

create trigger places_set_updated_at
  before update on public.places
  for each row execute function public.set_updated_at();

alter table public.places enable row level security;

create policy "places_owner_access" on public.places
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "places_requires_aal2" on public.places
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

comment on table public.places is
  'Owner places list (countries, cities, restaurants, attractions). Coordinates optional (OSM Nominatim or manual).';
