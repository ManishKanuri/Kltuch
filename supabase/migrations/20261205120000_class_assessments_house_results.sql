-- Two more tabs of the session sheet reach the dashboard (5 Dec 2026).
--
-- The once-a-minute sheet read (src/lib/sheet-pull.ts) now also copies:
--   - the Assessments tabs ("Assessments(600m)"): each class section's average
--     time and how many students were timed, into class_assessments;
--   - Tournament Backend: inter-house results (winner to fourth place), into
--     house_results.
-- The sheet is the only place these are entered, so the server's secret key is
-- the only writer: no write policies for anyone. Admins, the school and
-- coaches read them; visitors read them while the pilot's views are open.
-- Class averages only, never a student's own time.

create table public.class_assessments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  assessment text not null check (length(btrim(assessment)) between 1 and 80), -- "600m Walk/Run"
  grade smallint not null check (grade between 1 and 12),
  section text not null check (length(btrim(section)) between 1 and 8),
  status text not null check (status in ('Completed', 'Not Completed')),
  avg_seconds numeric(6, 1) check (avg_seconds > 0), -- 02:46 in the sheet is 166
  students_assessed integer check (students_assessed >= 0),
  remarks text check (length(remarks) <= 500),
  sheet_row integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, assessment, grade, section)
);

create trigger class_assessments_set_updated_at before update on public.class_assessments
  for each row execute function public.set_updated_at();

create table public.house_results (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  sport text not null check (length(btrim(sport)) between 1 and 60),
  category text not null default '' check (length(category) <= 60), -- Juniors, Seniors
  division text not null default '' check (length(division) <= 80), -- the sheet's EVENT / DIVISION
  event_date date,
  winner text check (length(winner) <= 60),
  runner_up text check (length(runner_up) <= 60),
  third_place text check (length(third_place) <= 60),
  fourth_place text check (length(fourth_place) <= 60),
  winner_score text check (length(winner_score) <= 30),
  runner_up_score text check (length(runner_up_score) <= 30),
  remarks text check (length(remarks) <= 500),
  sheet_row integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, sport, category, division)
);

create trigger house_results_set_updated_at before update on public.house_results
  for each row execute function public.set_updated_at();

alter table public.class_assessments enable row level security;
alter table public.house_results enable row level security;

create policy "admin reads class_assessments" on public.class_assessments
  for select using (public.current_role() = 'admin');
create policy "school reads own class_assessments" on public.class_assessments
  for select using (public.current_role() = 'school' and school_id = public.current_school_id());
create policy "coach reads own school class_assessments" on public.class_assessments
  for select using (
    public.current_role() = 'coach'
    and school_id = (select assigned_school_id from public.coaches where id = public.current_coach_id())
  );

create policy "admin reads house_results" on public.house_results
  for select using (public.current_role() = 'admin');
create policy "school reads own house_results" on public.house_results
  for select using (public.current_role() = 'school' and school_id = public.current_school_id());
create policy "coach reads own school house_results" on public.house_results
  for select using (
    public.current_role() = 'coach'
    and school_id = (select assigned_school_id from public.coaches where id = public.current_coach_id())
  );

-- Open pilot (see 20261026210613_open_access_pilot.sql): visitors read.
create policy "open pilot reads class assessments" on public.class_assessments
  for select to anon using (true);
create policy "open pilot reads house results" on public.house_results
  for select to anon using (true);

alter publication supabase_realtime add table public.class_assessments, public.house_results;
