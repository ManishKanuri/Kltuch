-- The dashboard reads the session sheet itself, and coaches get profiles (2 Dec 2026).
--
-- Until now edits in the Google Sheet reached the dashboard only through the
-- sheet's own script, which was never installed, so the dashboard stopped at
-- the 162 sessions loaded on 29 Nov. Now the dashboard pulls the sheet every
-- minute (src/lib/sheet-pull.ts): sessions from Session Management, and coach
-- attendance from the Coach Attendance tab the team keeps. The script is
-- still what sends dashboard edits to the sheet.

-- ---------- 1. Coach attendance as the sheet marks it ----------
-- P present, A absent, L leave, HD half day, H holiday. Late stays for marks
-- made in the dashboard before.
alter table public.coach_attendance drop constraint coach_attendance_status_check;
alter table public.coach_attendance add constraint coach_attendance_status_check
  check (status in ('Present', 'Late', 'Half Day', 'Leave', 'Absent', 'Holiday'));

create or replace function public.sync_attendance_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is null or (tg_op = 'UPDATE' and new.status is not distinct from old.status
                            and new.present is distinct from old.present) then
    new.status := case when new.present then 'Present' else 'Absent' end;
  end if;
  -- present = the coach worked that day.
  new.present := new.status in ('Present', 'Late', 'Half Day');
  return new;
end;
$$;

-- ---------- 2. Coach profiles ----------
-- name stays the short name the sheet uses (Kanna); full_name is for profiles.
alter table public.coaches
  add column full_name text check (length(full_name) <= 80),
  add column headline text check (length(headline) <= 120),
  add column bio text check (length(bio) <= 600),
  add column qualifications text[] not null default '{}' check (cardinality(qualifications) <= 12),
  add column achievements text[] not null default '{}' check (cardinality(achievements) <= 12),
  add column photo_url text check (length(photo_url) <= 300 and photo_url ~ '^(/coaches/|https://)');

-- ---------- 3. Where the pull keeps its place ----------
-- What the sheet said at the last pull, so only rows changed in the sheet are
-- applied (an edit made in the dashboard stays until that row changes in the
-- sheet). Server-only: RLS with no policies, and only the secret key reads it.
create table public.sheet_pull_state (
  id smallint primary key default 1 check (id = 1),
  snapshot jsonb,
  sheet_hash text,
  started_at timestamptz, -- a pull is running
  pulled_at timestamptz, -- the last pull finished
  changed_at timestamptz, -- the last pull that changed something
  result jsonb -- the last pull's outcome: counts, rows that couldn't load, warnings
);
alter table public.sheet_pull_state enable row level security;
revoke all on table public.sheet_pull_state from anon, authenticated;
insert into public.sheet_pull_state (id) values (1);

-- One pull at a time, and not more often than every gap_seconds: returns the
-- state when this caller may pull, nothing otherwise. A pull that died holds
-- the lock for two minutes at most.
create function public.sheet_pull_claim(gap_seconds integer)
returns setof public.sheet_pull_state
language sql
security definer
set search_path = ''
as $$
  update public.sheet_pull_state
     set started_at = now()
   where id = 1
     and (started_at is null or started_at < now() - interval '2 minutes')
     and (pulled_at is null or pulled_at < now() - make_interval(secs => gap_seconds))
  returning *;
$$;
revoke execute on function public.sheet_pull_claim(integer) from public, anon, authenticated;
grant execute on function public.sheet_pull_claim(integer) to service_role;

-- ---------- 4. Every minute ----------
-- The database asks the live dashboard to pull. The route needs no secret: it
-- only reads the sheet, and it runs at most every 20 seconds however often
-- it's called.
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'klutch-sheet-pull',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://kltuch.vercel.app/api/sheet-pull',
      body := '{"source": "schedule"}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);
