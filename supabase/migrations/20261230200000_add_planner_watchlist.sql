-- Planner: movies and series to watch (with optional TMDB id + poster path) and a private 1-10 rating.
-- Owner-only (RLS) and AAL2 like the rest of the planner. Only the TMDB id and poster *path* are stored;
-- the image itself is loaded from TMDB's CDN in the browser, never copied into our storage.
create table if not exists public.planner_watch_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('movie', 'tv')),
  title text not null check (char_length(title) between 1 and 200),
  -- Production / first-air year as reported by the source; null when unknown.
  release_year smallint check (release_year is null or release_year between 1870 and 2100),
  tmdb_id integer check (tmdb_id is null or tmdb_id > 0),
  poster_path text check (poster_path is null or (char_length(poster_path) <= 120 and poster_path ~ '^/[A-Za-z0-9._-]+$')),
  status text not null default 'want' check (status in ('want', 'watched')),
  watched_on date,
  -- Private 1-10 score, only after watching.
  rating smallint check (rating is null or rating between 1 and 10),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planner_watch_rating_needs_watched check (rating is null or status = 'watched'),
  constraint planner_watch_date_needs_watched check (watched_on is null or status = 'watched')
);
create unique index if not exists planner_watch_items_tmdb_uidx
  on public.planner_watch_items (owner_id, kind, tmdb_id) where tmdb_id is not null;
create index if not exists planner_watch_items_owner_idx on public.planner_watch_items (owner_id, status, created_at desc);
create trigger planner_watch_items_set_updated_at
  before update on public.planner_watch_items
  for each row execute function public.set_updated_at();

alter table public.planner_watch_items enable row level security;
create policy "planner_watch_items_owner_access" on public.planner_watch_items
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_watch_items_requires_aal2" on public.planner_watch_items
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
