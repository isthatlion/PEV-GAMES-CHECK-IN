-- Mini PEV Check: device model lists for the register form's dropdown.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- Admins then fill the lists in the app: Settings → Device models.

alter table public.settings
  add column if not exists device_models jsonb not null default '{}'::jsonb;
