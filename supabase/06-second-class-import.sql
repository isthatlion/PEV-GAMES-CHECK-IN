-- Mini PEV Check: racers in two classes + undoable ticket-list imports.
-- Run once in Supabase → SQL Editor. Safe to run again.

alter table public.people
  add column if not exists second_class jsonb,   -- { deviceType, deviceDesc, deviceCheck } for a racer's 2nd class
  add column if not exists import_batch text;    -- which "Import ticket list" run created this profile

create index if not exists people_import_batch on public.people (import_batch);
