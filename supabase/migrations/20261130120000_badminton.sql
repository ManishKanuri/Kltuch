-- Badminton replaces Football in the JGS programme (30 Nov 2026). Football
-- stays in the enum: a value can't be dropped while the type is in use, and
-- no session, coach or event uses it.
alter type public.sport add value if not exists 'Badminton';
