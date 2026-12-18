-- =====================================================================
-- Mini PEV Check — update 07: security tightening
--
-- Run once in Supabase: SQL Editor → new blank query → paste → Run.
-- Safe to run again. Nobody is signed out by running it, and PINs that
-- already work keep working.
--
-- What it does:
--   1. Setting or resetting a PIN signs that person out everywhere AT ONCE
--      (before, their old sign-in kept working for up to an hour).
--   2. New PINs must be 6 to 8 digits, and obvious ones (111111, 123456…)
--      are refused. Existing 4–5 digit PINs still work until reset.
--   3. "Who did it" can't be faked: for regular crew, the database writes
--      the signed-in person's name on the activity log, check-ins,
--      inspections and waivers. (Admins are exempt so a backup restore
--      keeps the original names.)
-- =====================================================================

-- ---------- 1. A PIN change cancels older sign-ins immediately ----------
alter table public.crew add column if not exists pin_set_at timestamptz;

-- True when this sign-in happened after the person's PIN was last set.
create or replace function public._fresh_sign_in(p_pin_set_at timestamptz) returns boolean
language sql stable set search_path = public as $$
  select p_pin_set_at is null
      or coalesce((auth.jwt() ->> 'iat')::bigint, 0) >= floor(extract(epoch from p_pin_set_at))::bigint;
$$;

create or replace function public.is_crew() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew
                 where login = lower(auth.jwt() ->> 'email') and has_pin
                   and public._fresh_sign_in(pin_set_at));
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew
                 where login = lower(auth.jwt() ->> 'email') and has_pin and is_admin
                   and public._fresh_sign_in(pin_set_at));
$$;

-- The signed-in crew member's name (null in the SQL editor).
create or replace function public.crew_name_now() returns text
language sql stable security definer set search_path = public as $$
  select name from public.crew where login = lower(auth.jwt() ->> 'email');
$$;

-- ---------- 2. Stronger PINs (same function as update 04, plus the new rules) ----------
create or replace function public._set_crew_pin(p_name text, p_pin text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_login text;
  v_id uuid;
  v_hash text;
begin
  if p_pin is null or p_pin !~ '^[0-9]{6,8}$' then
    raise exception 'PIN must be 6 to 8 digits';
  end if;
  if p_pin ~ '^(.)\1*$'
     or p_pin in ('123456', '1234567', '12345678', '654321', '7654321', '87654321', '012345', '123123', '121212') then
    raise exception 'That PIN is too easy to guess. Pick another';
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
    delete from auth.sessions where user_id = v_id;
  end if;

  update public.crew set has_pin = true, pin_set_at = now() where name = p_name;
end $$;
revoke all on function public._set_crew_pin(text, text) from public, anon, authenticated;

-- ---------- 3. Real names on the record ----------
create or replace function public.stamp_activity_by() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text := public.crew_name_now();
begin
  if v_name is not null and not public.is_admin() then
    new.by := v_name;
  end if;
  return new;
end $$;
drop trigger if exists activity_stamp_by on public.activity;
create trigger activity_stamp_by before insert on public.activity
  for each row execute function public.stamp_activity_by();

-- Sets key k of a JSON object to the name (leaves null / non-objects alone).
create or replace function public._stamp(j jsonb, k text, v_name text) returns jsonb
language sql immutable as $$
  select case when j is not null and jsonb_typeof(j) = 'object' then jsonb_set(j, array[k], to_jsonb(v_name)) else j end;
$$;

create or replace function public.stamp_people_by() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text := public.crew_name_now();
  v_new boolean := tg_op = 'INSERT';
begin
  if v_name is null or public.is_admin() then
    return new;
  end if;
  if new.checked_in_by is not null and (v_new or new.checked_in_by is distinct from old.checked_in_by
                                         or new.checked_in_at is distinct from old.checked_in_at) then
    new.checked_in_by := v_name;
  end if;
  if v_new or new.device_check is distinct from old.device_check then
    new.device_check := public._stamp(new.device_check, 'by', v_name);
  end if;
  if v_new or new.gear_check is distinct from old.gear_check then
    new.gear_check := public._stamp(new.gear_check, 'by', v_name);
  end if;
  if (new.second_class -> 'deviceCheck') is not null
     and jsonb_typeof(new.second_class -> 'deviceCheck') = 'object'
     and (v_new or (new.second_class -> 'deviceCheck') is distinct from (old.second_class -> 'deviceCheck')) then
    new.second_class := jsonb_set(new.second_class, '{deviceCheck,by}', to_jsonb(v_name));
  end if;
  if new.waiver is not null and (v_new or new.waiver is distinct from old.waiver) then
    new.waiver := public._stamp(new.waiver,
                    case when new.waiver ->> 'type' = 'paper' then 'recordedBy' else 'witnessedBy' end, v_name);
  end if;
  return new;
end $$;
drop trigger if exists people_stamp_by on public.people;
create trigger people_stamp_by before insert or update on public.people
  for each row execute function public.stamp_people_by();
