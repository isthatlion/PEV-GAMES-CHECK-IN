-- =====================================================================
-- Mini PEV Check — update 02: sign in by picking your name
--
-- Run once AFTER setup.sql: SQL Editor → New query → paste → Run.
-- Replaces email sign-in. Crew are added by name only; each person picks
-- their name on the lock screen and types their name as the password.
-- (Behind the scenes each name gets its own login so the activity log
-- records who did what.)
--
-- This resets the crew list to one admin: change 'Leo' below if needed.
-- =====================================================================

drop table if exists public.crew cascade;

create table public.crew (
  name      text primary key check (length(trim(name)) between 1 and 40),
  -- Internal login id derived from the name (never shown, never emailed).
  login     text generated always as
              (lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g')) || '@crew.minipev.app') stored unique,
  is_admin  boolean not null default false,
  added_at  timestamptz not null default now(),
  added_by  text
);
-- "Sam" and "sam" count as the same person.
create unique index crew_name_ci on public.crew (lower(trim(name)));

create or replace function public.is_crew() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew where login = lower(auth.jwt() ->> 'email'));
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew where login = lower(auth.jwt() ->> 'email') and is_admin);
$$;

-- Names for the lock-screen dropdown (readable before signing in).
create or replace function public.crew_names()
returns table (name text, login text)
language sql stable security definer set search_path = public as $$
  select name, login from public.crew order by lower(name);
$$;
revoke all on function public.crew_names() from public;
grant execute on function public.crew_names() to anon, authenticated;

alter table public.crew enable row level security;
create policy "crew can read crew" on public.crew for select to authenticated using (public.is_crew());
create policy "admins manage crew" on public.crew for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'crew') then
    alter publication supabase_realtime add table public.crew;
  end if;
end $$;

-- First admin.
insert into public.crew (name, is_admin, added_by) values ('Leo', true, 'setup')
on conflict do nothing;
