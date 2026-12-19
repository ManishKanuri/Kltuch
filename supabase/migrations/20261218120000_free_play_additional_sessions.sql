-- 18 Dec 2026. From 30 Nov the session sheet runs every PET period as
-- Supervised Free Play, and it has an "Additional PET Sessions" column: other
-- classes a session's coaches also took that day, as substitutions ("10K").
-- The dashboard's pull of the sheet (src/lib/sheet-pull.ts) fills both.

alter type public.sport add value if not exists 'Supervised Free Play';

alter table public.pet_sessions add column if not exists additional_sessions text;
comment on column public.pet_sessions.additional_sessions is
  'The sheet''s Additional PET Sessions cell: other classes this session''s coaches also took that day (substitutions), e.g. 10K.';
