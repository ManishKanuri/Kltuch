-- Only signed-in KLUTCH admins change anything (4 Dec 2026).
--
-- The admin view now needs a signed-in admin account (src/lib/access.ts,
-- ADMIN_SIGN_IN). The school and coach views still open without an account and
-- only show data, so visitors keep the "open pilot … reads" policies. Every
-- write policy for visitors goes: changes come only from signed-in admins
-- ("admin full access …" policies) and from the server's secret key (the
-- session sheet's pull and import).
drop policy "open pilot marks attendance" on public.coach_attendance;
drop policy "open pilot edits attendance" on public.coach_attendance;
drop policy "open pilot clears attendance" on public.coach_attendance;

drop policy "open pilot adds coaches" on public.coaches;
drop policy "open pilot edits coaches" on public.coaches;

drop policy "open pilot adds sessions" on public.pet_sessions;
drop policy "open pilot reports sessions" on public.pet_sessions;

drop policy "open pilot adds events" on public.school_events;
drop policy "open pilot edits events" on public.school_events;
drop policy "open pilot removes events" on public.school_events;

drop policy "open pilot edits schools" on public.schools;

drop policy "open pilot adds timetable slots" on public.timetable_slots;
drop policy "open pilot edits timetable" on public.timetable_slots;
