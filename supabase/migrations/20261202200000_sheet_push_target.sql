-- Attendance marked in the dashboard goes straight into the sheet (2 Dec 2026).
--
-- /api/sheet-push sends one mark at a time to the sheet's script, which writes
-- that cell of the Coach Attendance tab and says which cell it changed
-- (src/lib/sheet-push.ts, integrations/google-sheets). The script's address and
-- secret stay in private.sheet_sync; only the server's secret key reads them.
create function public.sheet_sync_target()
returns table (url text, secret text)
language sql
stable
security definer
set search_path = ''
as $$
  select url, secret from private.sheet_sync where id = 1;
$$;
revoke execute on function public.sheet_sync_target() from public, anon, authenticated;
grant execute on function public.sheet_sync_target() to service_role;
