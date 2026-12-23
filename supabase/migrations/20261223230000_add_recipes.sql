-- Recipes: owner-managed cookbook. Link + ingredients are optional; unknown stays NULL.
-- image_url is only a hotlinked address (no copy is stored). Ingredients are plain text lines.
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  source_url text check (source_url is null or (char_length(source_url) <= 2000 and source_url ~* '^https?://')),
  image_url text check (image_url is null or (char_length(image_url) <= 2000 and image_url ~* '^https?://')),
  meal_type text not null default 'other'
    check (meal_type in ('breakfast','lunch','dinner','soup','dessert','snack','drink','baking','other')),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  ingredients text[] not null default '{}' check (cardinality(ingredients) <= 100),
  instructions text check (instructions is null or char_length(instructions) <= 10000),
  notes text check (notes is null or char_length(notes) <= 2000),
  servings integer check (servings is null or servings between 1 and 100),
  total_minutes integer check (total_minutes is null or total_minutes between 1 and 10080),
  rating smallint check (rating is null or rating between 1 and 5),
  favorite boolean not null default false,
  planned_date date,
  last_cooked_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_owner_planned_idx on public.recipes (owner_id, planned_date);

create trigger recipes_set_updated_at
  before update on public.recipes
  for each row execute function public.set_updated_at();

alter table public.recipes enable row level security;

create policy "recipes_owner_access" on public.recipes
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "recipes_requires_aal2" on public.recipes
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

comment on table public.recipes is
  'Owner cookbook: link, hotlinked image address, meal type, tags, ingredient lines, optional planned date.';
