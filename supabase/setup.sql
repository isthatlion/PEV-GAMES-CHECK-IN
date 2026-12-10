-- =====================================================================
-- Mini PEV Check — live database setup (Supabase / Postgres)
--
-- Run once in your Supabase project: SQL Editor → New query → paste → Run.
-- Safe to run again: it only creates what is missing.
--
-- Before running, replace ADMIN_EMAIL_HERE (near the bottom) with the
-- email you will sign in with. That account becomes the first admin.
-- =====================================================================

-- ---------- Crew: who may use the app ----------
create table if not exists public.crew (
  email      text primary key check (email = lower(email)),
  name       text not null,
  is_admin   boolean not null default false,
  added_at   timestamptz not null default now(),
  added_by   text
);

-- ---------- Event settings (one row) ----------
create table if not exists public.settings (
  id          int primary key default 1 check (id = 1),
  event_name  text not null default 'The Mini PEV Games 2027',
  updated_at  timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

-- ---------- People: racers, volunteers, staff, spectators ----------
create table if not exists public.people (
  id              text primary key,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  role            text not null check (role in ('racer', 'volunteer', 'staff', 'spectator')),
  first_name      text not null default '',
  last_name       text not null default '',
  phone           text not null default '',
  email           text not null default '',
  is_minor        boolean not null default false,
  guardian_name   text not null default '',
  guardian_phone  text not null default '',
  emergency_name  text not null default '',
  emergency_phone text not null default '',
  bib             text not null default '',
  device_type     text not null default '',
  device_desc     text not null default '',
  notes           text not null default '',
  -- Waiver: { type: 'paper'|'digital', signedAt, signerName, signature?, version, ... }
  waiver          jsonb,
  checked_in_at   timestamptz,
  checked_in_by   text,
  -- Inspections: { result: 'pass'|'fail', items: {...}, notes, by, at }
  device_check    jsonb,
  gear_check      jsonb
);

-- Two racers can't share a bib number.
create unique index if not exists people_racer_bib_unique
  on public.people (bib) where role = 'racer' and bib <> '';

-- ---------- Activity log: who did what, when ----------
create table if not exists public.activity (
  id         text primary key,
  person_id  text not null references public.people (id) on delete cascade,
  at         timestamptz not null default now(),
  by         text not null,
  action     text not null
);
create index if not exists activity_person_idx on public.activity (person_id, at);

-- Keep updated_at fresh.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists people_touch on public.people;
create trigger people_touch before update on public.people
  for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------- Who is signed in? ----------
-- security definer: these read the crew table without tripping its own access rules.
create or replace function public.is_crew() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew where email = lower(auth.jwt() ->> 'email'));
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew where email = lower(auth.jwt() ->> 'email') and is_admin);
$$;

-- ---------- Access rules (Row Level Security) ----------
-- Nobody sees anything unless they are signed in AND on the crew list.
alter table public.crew     enable row level security;
alter table public.settings enable row level security;
alter table public.people   enable row level security;
alter table public.activity enable row level security;

drop policy if exists "crew can read crew" on public.crew;
create policy "crew can read crew" on public.crew for select to authenticated using (public.is_crew());
drop policy if exists "admins manage crew" on public.crew;
create policy "admins manage crew" on public.crew for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "crew read settings" on public.settings;
create policy "crew read settings" on public.settings for select to authenticated using (public.is_crew());
drop policy if exists "crew update settings" on public.settings;
create policy "crew update settings" on public.settings for update to authenticated
  using (public.is_crew()) with check (public.is_crew());

drop policy if exists "crew read people" on public.people;
create policy "crew read people" on public.people for select to authenticated using (public.is_crew());
drop policy if exists "crew add people" on public.people;
create policy "crew add people" on public.people for insert to authenticated with check (public.is_crew());
drop policy if exists "crew edit people" on public.people;
create policy "crew edit people" on public.people for update to authenticated
  using (public.is_crew()) with check (public.is_crew());
-- Deleting a person (and their waiver) is admin-only.
drop policy if exists "admins delete people" on public.people;
create policy "admins delete people" on public.people for delete to authenticated using (public.is_admin());

drop policy if exists "crew read activity" on public.activity;
create policy "crew read activity" on public.activity for select to authenticated using (public.is_crew());
drop policy if exists "crew add activity" on public.activity;
create policy "crew add activity" on public.activity for insert to authenticated with check (public.is_crew());
-- The activity log can't be edited or deleted from the app (only by deleting the person).

-- ---------- Live updates ----------
do $$
declare t text;
begin
  foreach t in array array['people', 'activity', 'settings', 'crew'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- First admin ----------
-- Replace ADMIN_EMAIL_HERE with your email (lowercase) and your name.
insert into public.crew (email, name, is_admin, added_by)
values (lower('ADMIN_EMAIL_HERE'), 'Event Admin', true, 'setup')
on conflict (email) do update set is_admin = true;
