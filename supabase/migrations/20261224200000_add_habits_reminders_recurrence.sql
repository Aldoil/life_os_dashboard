-- Planner: habits + check-ins, weekly review notes, reminders; to-do recurrence + duration; place rating.
-- All new tables are owner-only (RLS) and require AAL2 like the rest of the planner.

-- ---------- Habits ----------
create table if not exists public.planner_habits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  cadence text not null check (cadence in ('daily', 'weekly')),
  -- Check-ins wanted per week; only meaningful for weekly habits (daily = every day).
  weekly_target smallint check (weekly_target is null or weekly_target between 1 and 7),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planner_habits_weekly_target check ((cadence = 'weekly') = (weekly_target is not null))
);
create index if not exists planner_habits_owner_idx on public.planner_habits (owner_id, archived);
create trigger planner_habits_set_updated_at
  before update on public.planner_habits
  for each row execute function public.set_updated_at();

create table if not exists public.planner_habit_checkins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.planner_habits (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, local_date)
);
create index if not exists planner_habit_checkins_owner_date_idx
  on public.planner_habit_checkins (owner_id, local_date);

-- ---------- Weekly review notes (one per ISO week start / Monday) ----------
create table if not exists public.planner_weekly_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, week_start),
  constraint planner_weekly_notes_monday check (extract(isodow from week_start) = 1)
);
create trigger planner_weekly_notes_set_updated_at
  before update on public.planner_weekly_notes
  for each row execute function public.set_updated_at();

-- ---------- Reminders (shown while the app is open; no push in this slice) ----------
create table if not exists public.planner_reminders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  remind_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists planner_reminders_owner_status_idx
  on public.planner_reminders (owner_id, status, remind_at);
create trigger planner_reminders_set_updated_at
  before update on public.planner_reminders
  for each row execute function public.set_updated_at();

-- ---------- RLS for the new tables ----------
alter table public.planner_habits enable row level security;
alter table public.planner_habit_checkins enable row level security;
alter table public.planner_weekly_notes enable row level security;
alter table public.planner_reminders enable row level security;

create policy "planner_habits_owner_access" on public.planner_habits
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_habits_requires_aal2" on public.planner_habits
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy "planner_habit_checkins_owner_access" on public.planner_habit_checkins
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_habit_checkins_requires_aal2" on public.planner_habit_checkins
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy "planner_weekly_notes_owner_access" on public.planner_weekly_notes
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_weekly_notes_requires_aal2" on public.planner_weekly_notes
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy "planner_reminders_owner_access" on public.planner_reminders
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "planner_reminders_requires_aal2" on public.planner_reminders
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

-- A check-in must belong to a habit of the same owner.
create or replace function public.planner_checkin_same_owner()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from public.planner_habits h where h.id = new.habit_id and h.owner_id = new.owner_id) then
    raise exception 'habit must belong to the same owner' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger planner_habit_checkins_owner_check
  before insert or update of habit_id, owner_id on public.planner_habit_checkins
  for each row execute function public.planner_checkin_same_owner();

-- ---------- To-do recurrence + duration ----------
alter table public.todo_items
  add column if not exists recurrence text not null default 'none',
  add column if not exists duration_min smallint;
alter table public.todo_items
  add constraint todo_items_recurrence_check check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  add constraint todo_items_recurrence_needs_date check (recurrence = 'none' or due_date is not null),
  add constraint todo_items_duration_check check (duration_min is null or duration_min between 5 and 1440),
  add constraint todo_items_duration_needs_time check (duration_min is null or due_time is not null);

-- ---------- Place rating ----------
alter table public.places
  add column if not exists rating smallint;
alter table public.places
  add constraint places_rating_check check (rating is null or rating between 1 and 5);

comment on table public.planner_habits is 'Planner habits (daily or N times per week). Streaks are computed from check-ins.';
comment on table public.planner_reminders is 'In-app reminders: due ones are shown while the app is open and on return. No push.';
