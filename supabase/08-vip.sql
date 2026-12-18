-- =====================================================================
-- Mini PEV Check — update 08: VIP guests
--
-- Run once in Supabase: SQL Editor → new blank query → paste the
-- contents of this file → Run. Safe to run again.
--
-- Adds a "vip" column to people:
--   { greetWith, note, greetedAt, greetedBy }
-- (who greets them on arrival, and when someone did).
-- =====================================================================

alter table public.people add column if not exists vip jsonb;

-- "Greeted by" always shows the person actually signed in (regular crew can't
-- type someone else's name). Admins are exempt so a backup restore keeps names.
create or replace function public.stamp_vip_greeted_by() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if new.vip is null or jsonb_typeof(new.vip) <> 'object' or (new.vip ->> 'greetedAt') is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and (new.vip -> 'greetedAt') is not distinct from (old.vip -> 'greetedAt') then
    return new;
  end if;
  select name into v_name from public.crew where login = lower(auth.jwt() ->> 'email');
  if v_name is not null and not public.is_admin() then
    new.vip := jsonb_set(new.vip, '{greetedBy}', to_jsonb(v_name));
  end if;
  return new;
end $$;
drop trigger if exists people_stamp_vip on public.people;
create trigger people_stamp_vip before insert or update on public.people
  for each row execute function public.stamp_vip_greeted_by();
