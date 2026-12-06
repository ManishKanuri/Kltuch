-- Sign-in back on: removes every "open pilot" policy, so the database answers
-- only signed-in, approved people (admins, coaches, the school) by their role.
--
-- Not applied yet. When switching sign-in on (README, "Switching sign-in on"):
-- deploy with OPEN_ACCESS = false first, then copy this file into
-- supabase/migrations with a new timestamp and run `npx supabase db push`.

drop policy if exists "open pilot reads schools" on public.schools;
drop policy if exists "open pilot edits schools" on public.schools;

drop policy if exists "open pilot reads coaches" on public.coaches;
drop policy if exists "open pilot adds coaches" on public.coaches;
drop policy if exists "open pilot edits coaches" on public.coaches;

drop policy if exists "open pilot reads attendance" on public.coach_attendance;
drop policy if exists "open pilot marks attendance" on public.coach_attendance;
drop policy if exists "open pilot edits attendance" on public.coach_attendance;
drop policy if exists "open pilot clears attendance" on public.coach_attendance;

drop policy if exists "open pilot reads timetable" on public.timetable_slots;
drop policy if exists "open pilot adds timetable slots" on public.timetable_slots;
drop policy if exists "open pilot edits timetable" on public.timetable_slots;

drop policy if exists "open pilot reads sessions" on public.pet_sessions;
drop policy if exists "open pilot adds sessions" on public.pet_sessions;
drop policy if exists "open pilot reports sessions" on public.pet_sessions;

drop policy if exists "open pilot reads events" on public.school_events;
drop policy if exists "open pilot adds events" on public.school_events;
drop policy if exists "open pilot edits events" on public.school_events;
drop policy if exists "open pilot removes events" on public.school_events;

drop policy if exists "open pilot reads class assessments" on public.class_assessments;
drop policy if exists "open pilot reads house results" on public.house_results;
