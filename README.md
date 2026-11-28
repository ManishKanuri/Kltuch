# KLUTCH SportsEd — PET Programme Dashboard

Session tracking, coach attendance, tournaments and programme analytics for the
PET programme at Johnson Grammar School, Mallapur (Classes 8–12, 24 weeks from
2 November 2026). Next.js 15 (App Router) on Vercel, Supabase (Postgres, live
updates) in Mumbai. The look follows the KLUTCH Dashboard design deck
(November 2026): navy sidebar and header, white cards, the brand's orange, blue
and lime.

Live: https://kltuch.vercel.app

## Three levels

- **Admin** (KLUTCH) sees and changes everything:
  - Programme: Dashboard (Programme Overview), Session Tracking, Class Analytics,
    Coaches Information, Tournaments, Curriculum.
  - Operations: Session Management (record sessions, students taking part, extra
    sessions, school-closed days, the weekly timetable, adding later weeks), Coach
    Attendance (present, late, absent), Coach Analytics, Coach Onboarding, and,
    once sign-in is on, User Management (approving access).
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

Everything planned comes from `src/lib/programme.ts`:

- the master PET timetable (45 weekly slots; a slash pair such as 10J/10L is one
  session), with periods and times from the school's timetable PDF;
- the sports rotation (four blocks of six weeks: Football, Basketball,
  Volleyball) and the six-week curriculum codes and lessons;
- **coaches by sport**: each block, a coach takes the classes playing their sport;
  coaches who share a sport (Kanna and Sujatha, basketball) split those classes in
  class order, and a coach counts only from their joining date (`coachBySport`);
- reference holidays, which are reminders only.

Each session keeps the plan it was created with (sport, curriculum code, lesson,
teaching week) and a stable code such as `JGS-20261102-P8-8D`; extra sessions
get `-X1`, `-X2`. Sessions are loaded for 2 November to 30 December; later weeks
are added from Session Management > Weekly timetable once the school confirms
its calendar.

A session counts as **due** once its date has passed, or on the day once it's
recorded, and the **delivery rate** is completed out of due
(`src/lib/analytics.ts`), so an unrecorded session never counts as delivered.
Chart colours for statuses and sports were checked for colour-blind separation;
every chart also has a legend and a table view.

## Excel and Google Sheets

- **Export (Excel)** buttons download `.xlsx` files of what's on screen.
- **A Google Sheet that updates itself**: `integrations/google-sheets` has the
  Apps Script and a 10-minute setup. The sheet's "Live" tabs (sessions,
  summaries, attendance, coaches, tournaments) refresh within seconds of any
  change, fed by `/api/sheet-export`.
- Import from Excel waits for the programme workbook, so it can match its columns.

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

Load or top up the programme (safe to rerun; it never overwrites recorded
sessions or coach choices). `--reassign` gives every unrecorded session its
coach by sport again:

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
                api/users, api/forgot-password, api/sheet-export
  components/   shell (sidebar, header, start screens), auth (sign-in frame),
                charts, session dialogs, shared UI, icons
  lib/          programme plan and coach rule, analytics, report rows, store
                (data + saves), attention items, types, dates
  modules/      Dashboard, MyWeek, SessionTracking, ClassAnalytics, CoachesInfo,
                Tournaments, Curriculum, SessionManagement, CoachAttendance,
                CoachAnalytics, CoachOnboarding, UserManagement
public/brand/   logo, swooshes and athlete art from the design deck
integrations/   google-sheets (Apps Script + setup)
scripts/        seed-jgs.ts, connect-sheet.ts, set-email-templates.ts, invite-user.ts
supabase/       migrations, switch-on (applied when sign-in is switched on)
```
