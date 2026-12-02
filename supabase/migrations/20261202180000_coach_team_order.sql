-- Where each coach sits in the coaching team (2 Dec 2026).
--
-- The Coaches page and the dashboard's Coaching Team show the coaches side by
-- side in this order, one male and one female coach beside each other, each
-- sport's pair together: Kanna and Sujatha (Basketball), Sai and Samatha
-- (Volleyball). Coaches without a place follow, by name.
alter table public.coaches
  add column team_order smallint check (team_order between 1 and 99);

update public.coaches set team_order = 1 where id = '67daa256-b57f-41aa-b6f9-cc0b5a4b7857'; -- Kanna
update public.coaches set team_order = 2 where id = 'aac4300c-d4bd-44f0-8a56-6e4d55caa0e5'; -- Sujatha
update public.coaches set team_order = 3 where id = '684db08b-eaf7-4352-8772-74de79dd75e5'; -- Sai
update public.coaches set team_order = 4 where id = '0e238d9b-678c-4e19-8b83-5f2dfe2745fe'; -- Samatha
