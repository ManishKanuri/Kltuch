# KLUTCH SportsEd — PET Programme Dashboard

Session tracking, coach attendance, tournaments and programme analytics for the
PET programme at Johnson Grammar School, Mallapur (Classes 8–12, 24 weeks from
2 November 2026). Next.js 15 (App Router) on Vercel, Supabase (Postgres, live
updates) in Mumbai. The look follows the KLUTCH Dashboard design deck
(November 2026): navy sidebar and header, white cards, the brand's orange, blue
and lime.

Live: https://kltuch.vercel.app

## Three levels

- **Admin** (KLUTCH) sees and changes everything. The menu has KLUTCH Connect
  and the deck's five entries, with the admin's other pages as tabs inside them:
  - Dashboard: Programme overview, Class analytics, Fitness assessment.
  - Session Tracking: Session tracking, Session management (record sessions,
    both coaches, the drill or activity, students taking part, extra sessions,
    school-closed days).
  - Coach Management: Coaches, Attendance (as the sheet's Coach Attendance tab
    marks it: present, half day, leave, absent, holiday; weekly or monthly; an
    admin can mark a day, which goes straight into that cell of the sheet),
    Coach analytics, Onboarding.
  - Curriculum, Tournaments & Events, and User Management (admin accounts,
    and approving access once everyone signs in).
- **School** views only, signed in with the school's account (since 18 December
  2026): KLUTCH Connect (its first page), Dashboard (programme progress, the planned sport mix,
  the fitness assessment, week by week, skills practised, every section's
  season so far, sports each class played, missed sessions and why, this week
  and coming up; and the Fitness assessment page, from 5 December 2026), Session
  Tracking, Tournaments & Events, Coaches (photo, full name, headline, about,
  qualifications, achievements, expertise, sport, classes, phone) and coach
  Attendance (from 2 December 2026). It never sees KLUTCH's remarks or the
  curriculum.
- **Coach Attendance** (redesigned 18 December 2026) works a month at a time
  (the month picker, top right): a monthly overview band (coaches, working
  days marked, team attendance as coach-days worked out of coach-days marked,
  days worked, approved leave, absences), a coach-wise summary, the split of
  coach-days as a donut, and the daily register a week or the whole month at
  a time. It counts up to the last day the sheet has marked; holidays are left
  out and half days count as worked. The register opens on the latest week
  with marks.
- **The coaching team** shows side by side, one male and one female coach
  beside each other, each sport's pair together: `coaches.team_order`
  (Kanna, Sujatha, Sai, Samatha). Coaches without a place follow by name.
- **Inactive coaches** (Coach Management > Onboarding) disappear from the
  school and coach views, including the sessions they took (the other coach on
  each stays). Admins still see them, lighter.
- **Coach** views only: KLUTCH Connect, My Week, Session
  Tracking, Curriculum, Tournaments & Events. Admins record sessions and attendance.
- **KLUTCH Connect** (December 2026; `src/modules/Connect.tsx`, copy in
  `src/lib/connect.ts`): the school's sports newsletter, above the Dashboard in
  the menu and the school's first page (published 7 December 2026). Ten stories: the cover,
  the advisor and the founders open as full articles; the tournaments and team
  stories link to their pages; the rest are information only. Live from the
  dashboard: how many class sections the fitness assessment has reached, the
  coaches' photos, and the next event's date. With `published` false, only
  admins see an edition, marked as a draft, until the copy's checklist
  (approved photographs and quotes, the advisor's appointment, the founders'
  credentials, the assessment status, the athletics date) is confirmed. Photographs go in
  `public/connect/` and are set per story (`position` keeps the people in frame
  when a box crops the photo; `wide` marks a landscape one); an article can add a
  `gallery`, and `portraits` shows several side by side. The cover story, the
  advisor (with members of the Indian team), the basketball academy and the
  founders (three portraits cut from KLUTCH's collage, not matched to names)
  have KLUTCH's photographs, and the cover article shows two more; the other
  stories show brand artwork until theirs arrive. The masthead is kept slim so
  the cover headline shows without scrolling, down to 1280×600 laptops and
  360-wide phones.
  The serif is Newsreader.
- **Fitness assessment** (5 December 2026; `src/modules/Assessments.tsx`,
  `src/lib/assessment-model.ts`, charts in `src/modules/AssessmentCharts.tsx`):
  the sheet's Assessments(600m) tab, one average time per class section.
  Charts of each class's average time (against the school average) and one
  chart per class of its sections' times on a shared scale. Class-wise statistics (sections timed,
  students, average weighted by students, median, quickest, slowest, range),
  and a model that runs in the browser on the latest data: k-means groups the
  sections into quicker, middle and slower; a weighted regression measures the
  change per class year and how much class year explains; a robust z-score
  finds standouts; a correlation checks the times against PET sessions
  completed. Its findings are written out in words on the Programme overview
  and the Fitness assessment page. Class averages only, never a student's time.
- **Houses** show in their colours with their names: Aryabhatta red, Insat
  green, Rohini blue, Bhaskara yellow (`HousePill` in `src/components/ui.tsx`).
  Tournaments & Events congratulates each winner in a banner (latest first),
  lists the completed contests with winner and runner-up, and ranks the houses
  by points from the sheet's Tournament Backend tab: 4 for first, 2 for second,
  1 for third (`PLACE_POINTS`; an event added in the dashboard can set its own),
  then by first places. Contests without a winner are still to play; without
  a date they're listed by sport, dates to be announced.

## Access needs an admin's approval

Nobody gets into the dashboard without an admin approving their email:

1. A person opens **Request portal access** (`/request-access`, linked from the
   sign-in page) and gives their name, email and school. The form answers the
   same way whether or not that email already has access.
2. The request waits in **User Management > Access requests** (admins see a
   count on the bell). An admin approves it as admin, coach (linked to a coach
   record) or school, or turns it down with a note.
3. Approving creates the account with that role and emails an **activation
   link**; the person chooses a password and lands on their view.

Admins can also add someone directly, change roles, resend activation emails,
send password resets, and deactivate or reactivate accounts. Public sign-up is
off in Supabase, so every account comes through this approval; an account
without an approved role sees nothing (the database enforces it too).

**Since 4 December 2026 only admins sign in** (`src/lib/access.ts`:
`OPEN_ACCESS` and `ADMIN_SIGN_IN` are both true). The start screen still asks
who is using the dashboard. The school and coach views open for anyone with
the link and only show data. **KLUTCH admin** opens the admin sign-in
(`/login`): an admin account goes straight to the admin view, any other account
is refused. The database lets visitors read the programme's data and change
nothing; only signed-in admins write
(`supabase/migrations/20261204120000_admin_sign_in.sql`), plus the server's
secret key for the session sheet. Admins sign out from the account menu (top
right). More admins: User Management > Add a user with the admin role (they
get an activation email, which needs the email sender below), or Supabase >
Authentication > Users > Add user with a password, plus a `profiles` row with
role `admin`. The approval layer for everyone is built but stays off.

**Since 18 December 2026 the school signs in too** (`SCHOOL_SIGN_IN` in
`src/lib/access.ts`). On the start screen the school's button opens "School
sign-in" (`/login?view=school`); the school's account, or an admin, goes to
the school view, and a device that had picked the school view before is asked
to sign in. The account has role `school` and the programme's `school_id`; the
database's "school reads own …" policies let it read the school's data and
change nothing, and every server route still needs an admin. Make the account,
or give it a new password, with
`set -a && source .env.local && set +a && npx tsx scripts/create-school-login.ts <email> [--reset]`:
no email is sent, and the password is printed once. The coach views still open
without an account, and the database still lets visitors who aren't signed in
read the programme's data, because the coach views need it, until sign-in is
switched on for everyone below.

### Before switching sign-in on: an email sender

Activation and reset emails come from Supabase. Without your own sender it
only emails your Supabase team, at most two an hour. Set one up in Supabase >
Authentication > Emails > SMTP Settings, for example:

- **Gmail**: a KLUTCH Gmail account with 2-step verification and an *app
  password*; host `smtp.gmail.com`, port `465`, username and sender = the Gmail
  address, password = the app password.
- **Resend**: verify `klutchsportsedu.com` (DNS records), then host
  `smtp.resend.com`, port `465`, username `resend`, password = an API key.

Then raise the email rate limit (Authentication > Rate Limits) and brand the
emails: `set -a && source .env.local && set +a && npx tsx scripts/set-email-templates.ts`.

### Switching sign-in on

1. Check the admins have accounts (two admin accounts exist, including
   kanuri.m@northeastern.edu; add the other founders from User Management).
2. Set `OPEN_ACCESS` to `false` in `src/lib/access.ts` (leave `ADMIN_SIGN_IN`
   as it is) and deploy. The school and coaches then need accounts too.
3. Copy `supabase/switch-on/drop_open_pilot_policies.sql` into
   `supabase/migrations` with a new timestamp and run `npx supabase db push`.
   From then on the database answers only signed-in, approved people.

## The programme data

**The KLUTCH session sheet is the plan** (since 29 November 2026). Its
Session Management tab lists every session, and the dashboard reads it every
minute (see "The session sheet" below). Each session has:

- a date, class and section, but no period or time (the sheet has none);
- a sport and the drill or activity taught;
- two coaches, Coach 1 who leads and Coach 2 who assists;
- a status: Done, Not Done, Cancelled, Postponed, Holiday, or blank (not
  recorded).

Sessions are in the dashboard for every week the sheet has (2 November to
12 December on 2 December 2026). New weeks added in the sheet show up within a
minute.
In November the sheet shows each class alternating Basketball and Volleyball
week by week. The sheet decides which class plays which sport; there is no
rotation in the code any more.

From 30 November 2026 every session in the sheet is **Supervised Free Play**.
It's a session sport like the others in tallies, filters and the sport-wise
chart, but it has no curriculum and no planned share (`TAUGHT_SPORTS` in
`src/lib/types.ts` leaves it out of the curriculum, the planned mix and the
"sports delivered" count). Class 10's "S (3)" section is a combined group of
three sections and shows as `10S (3)`.

**Substitutions** come from the sheet's Additional PET Sessions column: the
classes sent to PET in that session's period because their own teacher was
away (`pet_sessions.additional_sessions`, `additionalClasses()` in
`src/lib/types.ts`). Session Tracking shows them per session and counts them
month by month.

The sports are Basketball, Volleyball and Badminton (Badminton replaced
Football on 30 Nov 2026). `src/lib/programme.ts` holds:

- the planned sport mix (`SPORT_PLAN`: Basketball 44%, Volleyball 44%,
  Badminton 12%), shown on the dashboard beside what each sport has completed;
- the six-week curriculum per sport, with Badminton's suggested drills, which
  the record forms suggest and the sheet's DRILLS/ACTIVITY list receives;
- the master PET timetable (45 weekly slots; a slash pair such as 10J/10L is one
  session), with periods and times from the school's timetable PDF;
- reference holidays, which are reminders only.

Sessions from the sheet get codes such as `JGS-20261102-8G` (letters and
digits only, so `10S (3)` becomes `JGS-20261207-10S3`). Older ones keep
`JGS-20261102-P8-8D`, and extra sessions get `-X1`, `-X2`. Add new weeks in
the sheet.

A session counts as **due** once its date has passed, or on the day once it's
recorded, and the **delivery rate** is completed out of due
(`src/lib/analytics.ts`), so an unrecorded session never counts as delivered.
A **holiday** is no class at all: it is left out of every count.
Chart colours for statuses and sports were checked for colour-blind separation;
every chart also has a legend and a table view.

## The session sheet (Google Sheets) and Excel

- **The dashboard reads the sheet every minute** (since 2 December 2026;
  `src/lib/sheet-pull.ts`). A database schedule (`pg_cron`) calls
  `/api/sheet-pull`, and so does the dashboard whenever it opens. It downloads
  the Session Management and Coach Attendance tabs and applies only what
  changed in the sheet since the last read, so an edit made in the dashboard
  stays until that row changes in the sheet. It also copies the Assessments
  tabs (any tab whose name starts "Assessment") into `class_assessments` and
  the Tournament Backend tab into `house_results` (`src/lib/sheet-tabs.ts`);
  those are entered only in the sheet, so the tables simply match it. Rows it can't load (an unknown
  coach, a sport it doesn't have) are listed in Session Management > Session
  Sheet, with the reason. It never removes more than about one session in
  ten at once.
- It needs the sheet shared as **anyone with the link can view** (Viewer, not
  Editor) and the sheet's ID in `SHEET_ID` (server only; `.env.local` and
  Vercel). `scripts/pull-sheet.ts` shows what a pull would change.
- **Attendance marked in the dashboard goes straight into the sheet**
  (`src/lib/sheet-push.ts`, `/api/sheet-push`): after the mark is saved, the
  server sends that one cell to the sheet's script, which writes it into the
  Coach Attendance tab and answers with the cell it changed; the admin sees
  which cell, or why the sheet didn't change. It needs the script below,
  deployed as a web app and connected.
- **Dashboard changes reach the sheet** only through the sheet's Apps Script
  (`integrations/google-sheets`, a 10-minute setup): dashboard changes go out
  through `/api/sheet-export`, and the script also sends sheet edits in
  through `/api/sheet-import` straight away. The row format is in
  `src/lib/sheet.ts`.
- The sheet was first loaded with `scripts/import-sheet.ts` (29 November). It
  replaced the earlier plan's unrecorded sessions and refuses to remove a
  recorded one.
- **Export (Excel)** buttons download `.xlsx` files of what's on screen.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

Needs `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server and scripts
only), `SUPABASE_ACCESS_TOKEN` (Supabase CLI and `scripts/connect-sheet.ts`
only), `SHEETS_EXPORT_TOKEN` (the Google Sheet feed; also set it in Vercel) and
`SHEET_ID` (the session sheet the dashboard reads; also in Vercel). The file is
git-ignored.

Set up the school, houses and coaches (safe to rerun). Sessions come from
the session sheet, not from this script:

```bash
set -a && source .env.local && set +a && npx tsx scripts/seed-jgs.ts
```

Database changes live in `supabase/migrations` (`npx supabase db push`). The
older demo tables (sessions, classes, assessments, fitness) are still in the
database with their sample rows; the app doesn't read them.

## Project structure

```
src/
  app/          root layout, login, request-access, api/invite-user (approve),
                api/users, api/forgot-password, api/sheet-export, api/sheet-import,
                api/sheet-pull
  components/   shell (sidebar, header, start screens), auth (sign-in frame),
                charts, session dialogs, sheet sync status, shared UI, icons
  lib/          programme plan and coach rule, analytics, assessment model, report
                rows, store (data + saves), sheet rows, import, pull and other tabs,
                attention items, types, dates
  modules/      Connect, Dashboard, MyWeek, SessionTracking, ClassAnalytics, Assessments, CoachesInfo,
                Tournaments, Curriculum, SessionManagement, CoachAttendance,
                CoachAnalytics, CoachOnboarding, UserManagement
public/brand/   logo, swooshes and athlete art from the design deck
integrations/   google-sheets (Apps Script + setup)
scripts/        seed-jgs.ts, import-sheet.ts, connect-sheet.ts, set-email-templates.ts, invite-user.ts
supabase/       migrations, switch-on (applied when sign-in is switched on)
```
