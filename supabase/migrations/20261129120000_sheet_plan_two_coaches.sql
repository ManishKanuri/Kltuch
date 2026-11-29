-- The Google Sheet becomes the programme's plan (29 Nov 2026).
--
-- The KLUTCH session sheet has no periods or times, puts two coaches on every
-- session (a lead and an assistant), records the drill or activity taught,
-- and marks holidays separately from cancellations. Sessions follow it.

-- A holiday is no class at all: it never counts as due or as missed.
alter type public.delivery_status add value if not exists 'Holiday';

alter table public.pet_sessions
  alter column period drop not null,
  alter column start_time drop not null,
  alter column end_time drop not null,
  add column if not exists assistant_coach_id uuid references public.coaches(id) on delete set null,
  add column if not exists activity text check (length(activity) <= 80);

comment on column public.pet_sessions.coach_id is 'Lead coach (Coach 1 in the sheet).';
comment on column public.pet_sessions.assistant_coach_id is 'Assisting coach (Coach 2 in the sheet).';
comment on column public.pet_sessions.activity is 'The drill or activity taught (DRILLS/ACTIVITY in the sheet).';

create index if not exists pet_sessions_assistant_date_idx on public.pet_sessions (assistant_coach_id, date);

-- Coaches may not change who takes a session, including the assistant.
create or replace function public.limit_coach_session_edits()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if public.current_role() = 'coach' and (
    new.code, new.school_id, new.slot_id, new.date, new.period, new.start_time, new.end_time,
    new.group_label, new.grade, new.teaching_week, new.block, new.week_in_block, new.sport,
    new.curriculum_code, new.lesson, new.coach_id, new.assistant_coach_id
  ) is distinct from (
    old.code, old.school_id, old.slot_id, old.date, old.period, old.start_time, old.end_time,
    old.group_label, old.grade, old.teaching_week, old.block, old.week_in_block, old.sport,
    old.curriculum_code, old.lesson, old.coach_id, old.assistant_coach_id
  ) then
    raise exception 'Coaches can only report a session''s status, reason, delivery date and remarks'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

-- Sessions created already recorded (from the sheet) get their report time too.
create or replace function public.stamp_session_report()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'Not reported' and new.reported_at is null then
      new.reported_at := now();
    end if;
  elsif new.status is distinct from old.status then
    new.reported_at := case when new.status = 'Not reported' then null else now() end;
  end if;
  return new;
end;
$function$;

drop trigger if exists pet_sessions_stamp_report_insert on public.pet_sessions;
create trigger pet_sessions_stamp_report_insert
  before insert on public.pet_sessions
  for each row execute function public.stamp_session_report();
