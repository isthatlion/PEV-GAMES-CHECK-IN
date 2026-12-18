-- =====================================================================
-- Mini PEV Check — update 09: crew choose their own PIN
--
-- Run AFTER 07-security.sql. SQL Editor → new blank query → paste the
-- contents of this file → Run. Safe to run again. Signs nobody out.
--
-- What it does:
--   • A PIN an admin sets for someone else is TEMPORARY: the first time
--     that person signs in, the app makes them pick their own PIN.
--   • Anyone signed in can change their own PIN (they must type the
--     current one). Same rules: 6–8 digits, no obvious PINs, and it
--     signs them out on their other devices.
--   • PINs people already have keep working and are not marked temporary.
-- =====================================================================

do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'crew' and column_name = 'pin_set_at') then
    raise exception 'Run supabase/07-security.sql first, then run this file again.';
  end if;
end $$;

alter table public.crew add column if not exists must_change_pin boolean not null default false;

-- Admins set PINs. A PIN set for someone else is temporary; your own is not.
create or replace function public.set_crew_pin(p_name text, p_pin text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can set PINs';
  end if;
  perform public._set_crew_pin(p_name, p_pin);
  update public.crew set must_change_pin = (lower(name) <> lower(coalesce(public.crew_name_now(), '')))
  where name = p_name;
end $$;
revoke all on function public.set_crew_pin(text, text) from public, anon;
grant execute on function public.set_crew_pin(text, text) to authenticated;

-- Change your own PIN: needs the current one. Signs you out everywhere;
-- the app signs you straight back in with the new PIN.
create or replace function public.change_my_pin(p_current text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_name text;
  v_login text;
  v_hash text;
begin
  select name, login into v_name, v_login from public.crew
  where login = lower(auth.jwt() ->> 'email') and has_pin and public._fresh_sign_in(pin_set_at);
  if v_name is null then
    raise exception 'Sign in again first';
  end if;
  select encrypted_password into v_hash from auth.users where email = v_login;
  if v_hash is null or p_current is null or extensions.crypt('minipev:' || p_current, v_hash) <> v_hash then
    raise exception 'Your current PIN is wrong';
  end if;
  if p_new = p_current then
    raise exception 'Pick a PIN that is different from your current one';
  end if;
  perform public._set_crew_pin(v_name, p_new);
  update public.crew set must_change_pin = false where name = v_name;
end $$;
revoke all on function public.change_my_pin(text, text) from public, anon;
grant execute on function public.change_my_pin(text, text) to authenticated;
