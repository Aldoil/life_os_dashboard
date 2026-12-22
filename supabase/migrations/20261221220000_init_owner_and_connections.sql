-- G1 Foundation: owner profile + integration connection framework.
-- LIFE OS is single-owner only (docs/01_PRODUCT.md). Public signup is
-- disabled at the Auth layer (supabase/config.jsonc); the one owner account
-- is provisioned out-of-band. RLS below is still enforced per-row as
-- defense-in-depth per docs/07_SECURITY_TESTING.md ("Single user is not a
-- reason to skip auth") and is exercised by the G1 "second-user denied"
-- test with a second synthetic auth user.

-- ---------------------------------------------------------------------------
-- owner_profile: one row per auth.users row. In practice only one row will
-- ever exist (the owner), but RLS still scopes every row to its own auth
-- user id rather than assuming "the only row" is always safe to return.
-- ---------------------------------------------------------------------------
create table if not exists public.owner_profile (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  locale text not null default 'pl' check (locale in ('pl', 'en')),
  timezone text not null default 'Europe/Warsaw',
  currency text not null default 'PLN',
  week_start text not null default 'monday' check (week_start in ('monday', 'sunday')),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.owner_profile is
  'Per-owner preferences (docs/modules/settings.md). Single row in practice.';

alter table public.owner_profile enable row level security;

-- Permissive policy: an authenticated user may only ever see/modify their
-- own row.
create policy "owner_profile_self_access"
  on public.owner_profile
  for all
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Restrictive policy: regardless of the above, every command requires AAL2
-- (completed TOTP challenge), per docs/07_SECURITY_TESTING.md
-- ("MFA AAL2 for authenticated private data and privileged actions") and the
-- Supabase MFA guide's "enforce for all users" template.
create policy "owner_profile_requires_aal2"
  on public.owner_profile
  as restrictive
  for all
  to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

-- ---------------------------------------------------------------------------
-- integration_connections: one row per (owner, provider). Tracks sync
-- health per the adapter contract in docs/02_ARCHITECTURE.md. No adapter
-- writes real data to this table until its gate (G3+); G1 only creates the
-- shape so Settings (later gate) has something real to read/write against.
-- ---------------------------------------------------------------------------
create table if not exists public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (
    provider in (
      'garmin', 'strava', 'lunch_flow', 'enable_banking', 'google_calendar',
      'icloud_calendar', 'xtb', 'twelve_data', 'stooq', 'nbp', 'open_meteo'
    )
  ),
  status text not null default 'disabled' check (
    status in ('healthy', 'stale', 'reauth', 'error', 'disabled', 'unsupported')
  ),
  -- AEAD-encrypted credential blob (never plaintext). Encryption/decryption
  -- happens in server-only adapter code using CREDENTIALS_ENCRYPTION_KEY,
  -- never in SQL. Null until the owner connects the provider.
  encrypted_credentials bytea,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  next_due_at timestamptz,
  coverage_start date,
  coverage_end date,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider)
);

comment on table public.integration_connections is
  'Per-provider sync health/status + encrypted credentials. See adapter contract in docs/02_ARCHITECTURE.md.';

alter table public.integration_connections enable row level security;

create policy "integration_connections_owner_access"
  on public.integration_connections
  for all
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "integration_connections_requires_aal2"
  on public.integration_connections
  as restrictive
  for all
  to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

-- No direct client access to encrypted_credentials is expected even for the
-- owner: route reads/writes through server-only service code in practice.
-- RLS above is the backstop, not the primary control, for that column.

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger owner_profile_set_updated_at
  before update on public.owner_profile
  for each row
  execute function public.set_updated_at();

create trigger integration_connections_set_updated_at
  before update on public.integration_connections
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-provision an owner_profile row whenever a new auth user is created.
-- Only one auth user is ever expected (signup is disabled); this just saves
-- a manual insert after provisioning the owner account.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.owner_profile (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();
