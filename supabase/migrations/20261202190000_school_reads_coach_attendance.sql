-- The school sees its coaches' attendance, by week and by month (2 Dec 2026).
--
-- Until now coach attendance was KLUTCH-internal (20261127203000_dashboard_v2
-- dropped the school's read). KLUTCH now shows it to the school on its Coaches
-- page. Read only: attendance is marked in the session sheet.
create policy "school reads own coaches attendance" on public.coach_attendance
  for select using (
    public.current_role() = 'school'
    and coach_id in (select id from public.coaches where assigned_school_id = public.current_school_id())
  );
