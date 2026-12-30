-- Planner goals: period-based, hierarchical, checkbox or numeric (manual or linked to an allowlisted metric).
-- Progress is computed in the app from source data (never stored); manual_progress is owner-entered.
-- A goal without a target is a checkbox goal (status done = achieved).
create table if not exists public.planner_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  parent_id uuid references public.planner_goals (id) on delete set null,
  period text not null check (period in ('day', 'week', 'month', 'quarter', 'year')),
  period_start date not null,
  period_end date not null,
  target numeric check (target is null or target > 0),
  unit text check (unit is null or char_length(unit) between 1 and 20),
  metric_key text check (
    metric_key is null or metric_key in (
      'sport.running.distance_m', 'sport.training.duration_sec', 'planner.tasks.completed'
    )
  ),
  manual_progress numeric check (manual_progress is null or manual_progress >= 0),
  status text not null default 'active' check (status in ('active', 'done', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planner_goals_period_order check (period_end >= period_start),
  constraint planner_goals_metric_needs_target check (metric_key is null or target is not null),
  constraint planner_goals_not_own_parent check (parent_id is null or parent_id <> id)
);

create index if not exists planner_goals_owner_period_idx on public.planner_goals (owner_id, period_start, period_end);
create index if not exists planner_goals_parent_idx on public.planner_goals (parent_id);

create trigger planner_goals_set_updated_at
  before update on public.planner_goals
  for each row execute function public.set_updated_at();

-- Parent must belong to the same owner and must not create a cycle (check violation 23514).
create or replace function public.planner_goals_check_parent()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  cursor_id uuid;
  parent_owner uuid;
  depth int := 0;
begin
  if new.parent_id is null then
    return new;
  end if;
  select owner_id into parent_owner from public.planner_goals where id = new.parent_id;
  if parent_owner is null or parent_owner <> new.owner_id then
    raise exception 'goal parent must exist and belong to the same owner' using errcode = '23514';
  end if;
  cursor_id := new.parent_id;
  while cursor_id is not null loop
    if cursor_id = new.id then
      raise exception 'goal hierarchy cycle' using errcode = '23514';
    end if;
    depth := depth + 1;
    if depth > 20 then
      raise exception 'goal hierarchy too deep' using errcode = '23514';
    end if;
    select parent_id into cursor_id from public.planner_goals where id = cursor_id;
  end loop;
  return new;
end;
$$;

create trigger planner_goals_parent_check
  before insert or update of parent_id on public.planner_goals
  for each row execute function public.planner_goals_check_parent();

alter table public.planner_goals enable row level security;

create policy "planner_goals_owner_access" on public.planner_goals
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "planner_goals_requires_aal2" on public.planner_goals
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

comment on table public.planner_goals is
  'Planner goals (period, hierarchy, checkbox or numeric). Progress is computed from source data; unknown is not zero.';

-- Tasks may link to a goal; deleting a goal keeps the task.
alter table public.todo_items
  add column if not exists goal_id uuid references public.planner_goals (id) on delete set null;
create index if not exists todo_items_goal_idx on public.todo_items (goal_id);
