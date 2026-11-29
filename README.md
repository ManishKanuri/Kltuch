# KLUTCH SportsEd — PET Programme Dashboard

Session tracking, coach attendance, tournaments and programme analytics for the
PET programme at Johnson Grammar School, Mallapur (Classes 8–12, 24 weeks from
2 November 2026). Next.js 15 (App Router) on Vercel, Supabase (Postgres, live
updates) in Mumbai. The look follows the KLUTCH Dashboard design deck
(November 2026): navy sidebar and header, white cards, the brand's orange, blue
and lime.

Live: https://kltuch.vercel.app

## Three levels

- **Admin** (KLUTCH) sees and changes everything. The menu has the deck's five
  entries, with the admin's other pages as tabs inside them:
  - Dashboard: Programme overview, Class analytics.
  - Session Tracking: Session tracking, Session management (record sessions,
    both coaches, the drill or activity, students taking part, extra sessions,
    school-closed days).
  - Coach Management: Coaches, Attendance (present, late, absent), Coach
    analytics, Onboarding.
  - Curriculum, Tournaments & Events, and, once sign-in is on, User Management
    (approving access).
- **School** views only: Dashboard (programme progress, missed sessions and why,
  this week and coming up), Session Tracking, Curriculum, Tournaments & Events,
  Coaches (name, sport, classes, qualifications, phone). It never sees coach
  attendance or KLUTCH's remarks.
- **Coach** views only: My Week, Session Tracking, Curriculum, Tournaments &
  Events. Admins record sessions and attendance.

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

**Sign-in is still off for the pilot** (`src/lib/access.ts`): each device picks a
view on the start screen and anyone with the link can open any view, so the
approval layer is built but not switched on yet.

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

1. Check the admins have accounts (kanuri.m@northeastern.edu already does; add
   the other founders from User Management once it's on, or invite them first).
2. Set `OPEN_ACCESS` to `false` in `src/lib/access.ts` and deploy.
3. Copy `supabase/switch-on/drop_open_pilot_policies.sql` into
   `supabase/migrations` with a new timestamp and run `npx supabase db push`.
   From then on the database answers only signed-in, approved people.

## The programme data

**The KLUTCH session sheet is the plan** (since 29 November 2026). Its
Session Management tab lists every session, and the dashboard and the sheet
stay in step both ways (see "The session sheet" below). Each session has:

- a date, class and section, but no period or time (the sheet has none);
- a sport and the drill or activity taught;
- two coaches, Coach 1 who leads and Coach 2 who assists;
- a status: Done, Not Done, Cancelled, Postponed, Holiday, or blank (not
  recorded).

Sessions are in the dashboard for 2–28 November, the weeks in the sheet.
Later weeks get added in the sheet (or the dashboard) once they're planned.
In November the sheet shows each class alternating Basketball and Volleyball
week by week. The six-week rotation and curriculum in `src/lib/programme.ts`,
shown on the Curriculum page, are the earlier plan and are still to be updated.

The earlier plan in `src/lib/programme.ts`:

- the master PET timetable (45 weekly slots; a slash pair such as 10J/10L is one
  session), with periods and times from the school's timetable PDF;
- the sports rotation (four blocks of six weeks: Football, Basketball,
  Volleyball) and the six-week curriculum codes and lessons;
- **coaches by sport** ("Assign by sport" on Onboarding): each block, a coach
  takes the classes playing their sport, and a coach counts only from their
  joining date (`coachBySport`);
- reference holidays, which are reminders only.

Sessions from the sheet get codes such as `JGS-20261102-8G`. Older ones keep
`JGS-20261102-P8-8D`, and extra sessions get `-X1`, `-X2`. Session Management >
Weekly timetable still follows the earlier timetable and rotation, so add new
weeks in the sheet until the new plan is in `programme.ts`.

A session counts as **due** once its date has passed, or on the day once it's
recorded, and the **delivery rate** is completed out of due
(`src/lib/analytics.ts`), so an unrecorded session never counts as delivered.
A **holiday** is no class at all: it is left out of every count.
Chart colours for statuses and sports were checked for colour-blind separation;
every chart also has a legend and a table view.

## The session sheet (Google Sheets) and Excel

- **The session sheet and the dashboard are kept in step both ways.**
  `integrations/google-sheets` has the Apps Script, a 10-minute setup and the
  rules for working in the sheet. Edits in the sheet reach the dashboard
  through `/api/sheet-import` (`src/lib/sheet-import.ts`), and dashboard
  changes reach the sheet through `/api/sheet-export`. The row format is in
  `src/lib/sheet.ts`.
- The sheet was first loaded with `scripts/import-sheet.ts`. It replaced the
  earlier plan's unrecorded sessions and refuses to remove a recorded one.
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
only), and `SHEETS_EXPORT_TOKEN` (the Google Sheet feed; also set it in Vercel).
The file is git-ignored.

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
                api/users, api/forgot-password, api/sheet-export, api/sheet-import
  components/   shell (sidebar, header, start screens), auth (sign-in frame),
                charts, session dialogs, shared UI, icons
  lib/          programme plan and coach rule, analytics, report rows, store
                (data + saves), sheet rows and import, attention items, types, dates
  modules/      Dashboard, MyWeek, SessionTracking, ClassAnalytics, CoachesInfo,
                Tournaments, Curriculum, SessionManagement, CoachAttendance,
                CoachAnalytics, CoachOnboarding, UserManagement
public/brand/   logo, swooshes and athlete art from the design deck
integrations/   google-sheets (Apps Script + setup)
scripts/        seed-jgs.ts, import-sheet.ts, connect-sheet.ts, set-email-templates.ts, invite-user.ts
supabase/       migrations, switch-on (applied when sign-in is switched on)
```
