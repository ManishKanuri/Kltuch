-- The dashboard's second design (the KLUTCH Dashboard deck, November 2026).
-- Coaches get a sport and a profile, attendance gets "Late", sessions record
-- how many students took part, and the school's tournaments and events are
-- tracked. From now on admins record everything; coaches and the school only
-- view. Additive only: no rows are removed.

-- ---------- 1. Coach profile ----------
-- A coach's sport decides which sessions they take: each block, the classes
-- playing that sport (src/lib/programme.ts, coachBySport).
alter table public.coaches
  add column sport public.sport,
  add column qualification text check (length(qualification) <= 80),
  add column experience_years smallint check (experience_years between 0 and 60),
  add column specialisation text check (length(specialisation) <= 200),
  add column joining_date date,
  add column end_date date,
  add constraint coaches_end_after_joining
    check (end_date is null or joining_date is null or end_date >= joining_date);

-- ---------- 2. Late arrivals ----------
-- status is the mark; present stays in step with it (late counts as present)
-- so anything still reading present keeps working.
alter table public.coach_attendance
  add column status text check (status in ('Present', 'Late', 'Absent'));

update public.coach_attendance set status = case when present then 'Present' else 'Absent' end;

create function public.sync_attendance_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is null or (tg_op = 'UPDATE' and new.status is not distinct from old.status
                            and new.present is distinct from old.present) then
    new.status := case when new.present then 'Present' else 'Absent' end;
  end if;
  new.present := new.status <> 'Absent';
  return new;
end;
$$;

create trigger coach_attendance_sync_status before insert or update on public.coach_attendance
  for each row execute function public.sync_attendance_status();

-- Constraints are checked after BEFORE triggers, so an insert that only sends
-- present still gets its status filled in first.
alter table public.coach_attendance alter column status set not null;

-- ---------- 3. Students per session ----------
alter table public.pet_sessions
  add column students_present smallint check (students_present between 0 and 300);

-- ---------- 4. Tournaments and events ----------
-- The school's houses, for the inter-house points table.
alter table public.schools add column houses text[] not null default '{}';

create table public.school_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  category text not null check (category in ('Inter-House', 'Interschool', 'Other')),
  name text not null check (length(btrim(name)) between 1 and 120),
  sport text check (length(sport) <= 40),
  event_date date not null,
  end_date date check (end_date is null or end_date >= event_date),
  classes text check (length(classes) <= 40), -- "9–10"
  gender text check (gender in ('Boys', 'Girls', 'Mixed')),
  venue text check (length(venue) <= 120),
  participants integer check (participants between 0 and 10000),
  winner text check (length(winner) <= 120),
  runner_up text check (length(runner_up) <= 120),
  result text check (length(result) <= 120), -- interschool: how JGS finished
  -- Inter-house: points each house earned at this event, typed in by the admin.
  house_points jsonb not null default '{}'::jsonb check (jsonb_typeof(house_points) = 'object'),
  notes text check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index school_events_school_date_idx on public.school_events(school_id, event_date);

create trigger school_events_set_updated_at before update on public.school_events
  for each row execute function public.set_updated_at();

alter table public.school_events enable row level security;

create policy "admin full access school_events" on public.school_events
  for all using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

create policy "coach reads own school events" on public.school_events
  for select using (
    public.current_role() = 'coach'
    and school_id = (select assigned_school_id from public.coaches where id = public.current_coach_id())
  );

create policy "school reads own events" on public.school_events
  for select using (public.current_role() = 'school' and school_id = public.current_school_id());

alter publication supabase_realtime add table public.school_events;

-- ---------- 5. Coaches and the school only view ----------
drop policy "coach reports own sessions" on public.pet_sessions;

drop policy "coach manages own attendance" on public.coach_attendance;
create policy "coach reads own attendance" on public.coach_attendance
  for select using (public.current_role() = 'coach' and coach_id = public.current_coach_id());

-- Coach attendance is KLUTCH-internal.
drop policy "school reads own coaches attendance" on public.coach_attendance;

-- ---------- 6. Open pilot (see 20261026210613_open_access_pilot.sql) ----------
-- Same rule as before: drop every "open pilot …" policy when sign-in returns.
create policy "open pilot reads events" on public.school_events
  for select to anon using (true);
create policy "open pilot adds events" on public.school_events
  for insert to anon with check (true);
create policy "open pilot edits events" on public.school_events
  for update to anon using (true) with check (true);
create policy "open pilot removes events" on public.school_events
  for delete to anon using (true);

-- The admin edits the school's list of houses.
create policy "open pilot edits schools" on public.schools
  for update to anon using (true) with check (true);

-- ---------- 7. Google Sheet sync ----------
-- After any change to the programme's data, ping the Google Sheet's script so
-- it reloads its tabs from /api/sheet-export (integrations/google-sheets).
-- The script's address and shared secret live in a table the API can't reach;
-- scripts/connect-sheet.ts fills it in. Until then nothing is sent.
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.sheet_sync (
  id smallint primary key default 1 check (id = 1),
  url text not null check (url like 'https://script.google.com/%'),
  secret text not null check (length(secret) >= 24),
  updated_at timestamptz not null default now()
);

create function private.ping_sheet()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target private.sheet_sync;
begin
  select * into target from private.sheet_sync where id = 1;
  if found then
    perform net.http_post(
      url := target.url,
      body := jsonb_build_object('secret', target.secret, 'table', tg_table_name),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 5000
    );
  end if;
  return null;
end;
$$;

-- Once per statement, so a bulk change (a closed school day, a reassignment)
-- sends one ping, not one per row.
create trigger pet_sessions_ping_sheet after insert or update or delete on public.pet_sessions
  for each statement execute function private.ping_sheet();
create trigger coach_attendance_ping_sheet after insert or update or delete on public.coach_attendance
  for each statement execute function private.ping_sheet();
create trigger coaches_ping_sheet after insert or update or delete on public.coaches
  for each statement execute function private.ping_sheet();
create trigger school_events_ping_sheet after insert or update or delete on public.school_events
  for each statement execute function private.ping_sheet();
