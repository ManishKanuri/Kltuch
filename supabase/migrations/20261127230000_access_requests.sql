-- Access needs an admin's approval. Anyone can ask (Request portal access);
-- only admins can see the requests, and approving one sends that email an
-- activation link (src/app/api/invite-user). Public sign-up stays off in the
-- Auth settings, so an account exists only once an admin has approved it.

create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 2 and 80),
  email text not null check (length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  school_name text check (length(school_name) <= 120),
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  role public.role, -- what the admin granted, once approved
  note text check (length(note) <= 500),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- One open request per email.
create unique index access_requests_one_pending on public.access_requests (lower(email)) where status = 'Pending';
create index access_requests_created_idx on public.access_requests (created_at desc);

alter table public.access_requests enable row level security;

create policy "admin full access access_requests" on public.access_requests
  for all using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

alter publication supabase_realtime add table public.access_requests;

-- The only way in for people who aren't signed in. It answers the same way
-- whether or not the email already has an account or an open request, so the
-- form can't be used to find out who has access.
create function public.request_access(p_full_name text, p_email text, p_school_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_email text := lower(btrim(p_email));
  clean_name text := btrim(p_full_name);
begin
  if clean_name is null or length(clean_name) not between 2 and 80 then
    raise exception 'Enter your full name.' using errcode = '22023';
  end if;
  if clean_email is null or length(clean_email) > 254 or clean_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_school_name, ''))) > 120 then
    raise exception 'The school name is too long.' using errcode = '22023';
  end if;

  -- A flood guard for a public form.
  if (select count(*) from public.access_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many requests right now. Try again in an hour.' using errcode = '54000';
  end if;

  if exists (select 1 from auth.users where lower(email) = clean_email)
     or exists (select 1 from public.access_requests where lower(email) = clean_email and status = 'Pending') then
    return;
  end if;

  begin
    insert into public.access_requests (full_name, email, school_name)
    values (clean_name, clean_email, nullif(btrim(coalesce(p_school_name, '')), ''));
  exception when unique_violation then
    return; -- the same email asked twice at once
  end;
end;
$$;

revoke all on function public.request_access(text, text, text) from public;
grant execute on function public.request_access(text, text, text) to anon, authenticated;
