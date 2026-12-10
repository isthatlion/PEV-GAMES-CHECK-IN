-- =====================================================================
-- Mini PEV Check — update 04: PINs set by admins
--
-- Run once in Supabase: SQL Editor → new blank query → paste → Run.
-- BEFORE running: replace 0000 on the last line with the PIN you want
-- (4–8 digits). Keep it to yourself.
--
-- What it does:
--   • Crew sign in with their name + a PIN that an admin sets.
--   • Signs EVERYONE out and locks the old "name as password" logins.
--   • Nobody can create their own login: only admins, by setting a PIN.
--   • Only you (Leo) get a PIN now; set the others in the app.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

alter table public.crew add column if not exists has_pin boolean not null default false;

-- Signed in AND on the crew list AND given a PIN by an admin.
create or replace function public.is_crew() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew
                 where login = lower(auth.jwt() ->> 'email') and has_pin);
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew
                 where login = lower(auth.jwt() ->> 'email') and has_pin and is_admin);
$$;

-- Lock-screen dropdown: names, and whether each has a PIN yet.
drop function if exists public.crew_names();
create function public.crew_names()
returns table (name text, login text, has_pin boolean)
language sql stable security definer set search_path = public as $$
  select name, login, has_pin from public.crew order by lower(name);
$$;
revoke all on function public.crew_names() from public;
grant execute on function public.crew_names() to anon, authenticated;

-- Internal: set a PIN (creates the login if needed). Not callable from the app directly.
create or replace function public._set_crew_pin(p_name text, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_login text;
  v_id uuid;
  v_hash text;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then
    raise exception 'PIN must be 4 to 8 digits';
  end if;
  if p_pin = '0000' then
    raise exception 'Pick a PIN other than 0000';
  end if;
  select login into v_login from public.crew where name = p_name;
  if v_login is null then
    raise exception 'No crew member named %', p_name;
  end if;
  v_hash := extensions.crypt('minipev:' || p_pin, extensions.gen_salt('bf'));

  select id into v_id from auth.users where email = v_login;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_login, v_hash, now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
      '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', v_login, 'email_verified', true),
            'email', now(), now(), now());
  else
    update auth.users set encrypted_password = v_hash, email_confirmed_at = coalesce(email_confirmed_at, now()),
      updated_at = now() where id = v_id;
    -- A new PIN signs that person out everywhere.
    delete from auth.sessions where user_id = v_id;
  end if;

  update public.crew set has_pin = true where name = p_name;
end $$;
revoke all on function public._set_crew_pin(text, text) from public, anon, authenticated;

-- What the app calls: admins only.
create or replace function public.set_crew_pin(p_name text, p_pin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can set PINs';
  end if;
  perform public._set_crew_pin(p_name, p_pin);
end $$;
revoke all on function public.set_crew_pin(text, text) from public, anon;
grant execute on function public.set_crew_pin(text, text) to authenticated;

-- Lock every old name-as-password login and sign everyone out.
update auth.users
set encrypted_password = extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf'))
where email like '%@crew.minipev.app';
delete from auth.sessions
where user_id in (select id from auth.users where email like '%@crew.minipev.app');
update public.crew set has_pin = false;

-- Your PIN. Replace 0000 before running.
select public._set_crew_pin('Leo', '0000');
