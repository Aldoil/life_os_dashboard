-- Planner to-dos: priority (low / normal / high) and an "in_progress" status.
-- done <=> completed_at stays enforced by todo_items_done_has_timestamp (in_progress and todo have no completion time).
alter table public.todo_items
  add column if not exists priority text not null default 'normal';
alter table public.todo_items
  add constraint todo_items_priority_check check (priority in ('low', 'normal', 'high'));

alter table public.todo_items drop constraint if exists todo_items_status_check;
alter table public.todo_items
  add constraint todo_items_status_check check (status in ('todo', 'in_progress', 'done'));

create index if not exists todo_items_owner_priority_idx on public.todo_items (owner_id, priority, due_date);
