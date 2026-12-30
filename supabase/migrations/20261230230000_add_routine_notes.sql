-- Routine: optional longer description (e.g. the steps and products of a skin-care routine).
alter table public.planner_routines
  add column if not exists notes text check (notes is null or char_length(notes) <= 4000);
