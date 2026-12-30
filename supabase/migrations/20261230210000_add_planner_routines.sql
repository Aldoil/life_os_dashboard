-- Planner: daily routine. A routine is a recurring item tied to weekdays (ISO 1=Mon..7=Sun) and an optional start time.
-- It repeats by rule (computed on read, no rows are pre-generated); only completions are stored per local date.
-- Owner-only (RLS) and AAL2 like the rest of the planner.
create table if not exists public.planner_routines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  weekdays smallint[] not null check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
  start_time time,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists planner_routines_owner_idx on public.planner_routines (owner_id, archived);
create trigger planner_routines_set_updated_at
  before update on public.planner_routines
  for each row execute function public.set_updated_at();

create table if not exists public.planner_routine_checkins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid not null references public.planner_routines (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  unique (routine_id, local_date)
);
create index if not exists planner_routine_checkins_owner_date_idx
  on public.planner_routine_checkins (owner_id, local_date);

-- A completion must belong to a routine of the same owner.
create or replace function public.planner_routine_checkin_same_owner()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from public.planner_routines r where r.id = new.routine_id and r.owner_id = new.owner_id) then
    raise exception 'routine must belong to the same owner' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger planner_routine_checkins_owner_check
  before insert or update of routine_id, owner_id on public.planner_routine_checkins
  for each row execute function public.planner_routine_checkin_same_owner();

alter table public.planner_routines enable row level security;
alter table public.planner_routine_checkins enable row level security;
create policy "planner_routines_owner_access" on public.planner_routines
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_routines_requires_aal2" on public.planner_routines
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "planner_routine_checkins_owner_access" on public.planner_routine_checkins
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_routine_checkins_requires_aal2" on public.planner_routine_checkins
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
