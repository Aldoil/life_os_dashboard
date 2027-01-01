-- Languages module: the owner's languages, a word base with spaced-repetition stats, grammar and other notes.
-- Owner-only (RLS) and AAL2 like the rest of the app. Everything here is the owner's own typed/imported text.

create table if not exists public.study_languages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists study_languages_owner_name_uidx on public.study_languages (owner_id, lower(name));
create trigger study_languages_set_updated_at
  before update on public.study_languages
  for each row execute function public.set_updated_at();

create table if not exists public.study_words (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  language_id uuid not null references public.study_languages (id) on delete cascade,
  term text not null check (char_length(term) between 1 and 200),
  translation text not null check (char_length(translation) between 1 and 300),
  example text check (example is null or char_length(example) <= 500),
  -- Leitner box 0 (new / not known) .. 5 (well known); drives how often the word is drawn.
  box smallint not null default 0 check (box between 0 and 5),
  seen_count integer not null default 0 check (seen_count >= 0),
  known_count integer not null default 0 check (known_count >= 0 and known_count <= seen_count),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists study_words_unique_pair_uidx
  on public.study_words (language_id, lower(term), lower(translation));
create index if not exists study_words_owner_language_idx on public.study_words (owner_id, language_id);
create trigger study_words_set_updated_at
  before update on public.study_words
  for each row execute function public.set_updated_at();

create table if not exists public.study_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  language_id uuid not null references public.study_languages (id) on delete cascade,
  section text not null check (section in ('grammar', 'notes')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists study_notes_owner_language_idx on public.study_notes (owner_id, language_id, section);
create trigger study_notes_set_updated_at
  before update on public.study_notes
  for each row execute function public.set_updated_at();

-- A word/note must belong to a language of the same owner.
create or replace function public.study_same_owner()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from public.study_languages l where l.id = new.language_id and l.owner_id = new.owner_id) then
    raise exception 'language must belong to the same owner' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger study_words_owner_check
  before insert or update of language_id, owner_id on public.study_words
  for each row execute function public.study_same_owner();
create trigger study_notes_owner_check
  before insert or update of language_id, owner_id on public.study_notes
  for each row execute function public.study_same_owner();

alter table public.study_languages enable row level security;
alter table public.study_words enable row level security;
alter table public.study_notes enable row level security;
create policy "study_languages_owner_access" on public.study_languages
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "study_languages_requires_aal2" on public.study_languages
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "study_words_owner_access" on public.study_words
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "study_words_requires_aal2" on public.study_words
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "study_notes_owner_access" on public.study_notes
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "study_notes_requires_aal2" on public.study_notes
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
