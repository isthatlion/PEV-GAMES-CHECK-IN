-- Mini PEV Check — update 03: blank every stored phone number and email.
-- Run once in Supabase: SQL Editor → new blank query → paste → Run.
-- Names, waivers, check-ins and inspections are not touched.
update public.people
set phone = '', email = '', guardian_phone = '', emergency_phone = ''
where phone <> '' or email <> '' or guardian_phone <> '' or emergency_phone <> '';

-- Should show 0 when done.
select count(*) as people_still_with_contact_info
from public.people
where phone <> '' or email <> '' or guardian_phone <> '' or emergency_phone <> '';
