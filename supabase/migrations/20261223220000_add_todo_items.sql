-- Planner: local "things to do" (tasks and places to visit). Owner-managed, no external source.
-- Every field except status is optional; an item needs at least a title, description or place.
-- Items without a due date simply never appear on a calendar. Done items are kept (status + timestamp).
create table if not exists public.todo_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text check (title is null or char_length(title) between 1 and 160),
  description text check (description is null or char_length(description) between 1 and 2000),
  people text[] not null default '{}' check (cardinality(people) <= 10),
  category text check (category is null or char_length(category) between 1 and 40),
  place text check (place is null or char_length(place) between 1 and 160),
  due_date date,
  status text not null default 'todo' check (status in ('todo', 'done')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint todo_items_has_content check (title is not null or description is not null or place is not null),
  constraint todo_items_done_has_timestamp check ((status = 'done') = (completed_at is not null))
);

create index if not exists todo_items_owner_status_date_idx
  on public.todo_items (owner_id, status, due_date);

create trigger todo_items_set_updated_at
  before update on public.todo_items
  for each row execute function public.set_updated_at();

alter table public.todo_items enable row level security;

create policy "todo_items_owner_access" on public.todo_items
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "todo_items_requires_aal2" on public.todo_items
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

comment on table public.todo_items is
  'Local to-do / places-to-visit list (planner). Optional fields stay NULL; done items are kept with completed_at.';
