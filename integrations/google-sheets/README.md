# The session sheet and the dashboard, kept in step

**Since 2 December 2026 the dashboard reads the sheet by itself every minute**
(`src/lib/sheet-pull.ts`): the Session Management tab and the team's Coach
Attendance tab. So sheet -> dashboard works without this script, as long as the
sheet stays shared as "anyone with the link can view". This script is what
sends dashboard changes into the sheet, and it makes sheet edits arrive within
seconds instead of a minute.

With the script installed, the KLUTCH session sheet in Google Sheets and the
dashboard hold the same sessions, and either can be edited:

- **Change or add a row in the sheet's Session Management tab** and the
  dashboard follows within a few seconds.
- **Record or change a session in the dashboard** and its row in the sheet
  follows within a few seconds.
- **Mark a coach's day in the dashboard** (Coach Management > Attendance) and
  that one cell of the Coach Attendance tab changes at once: P, HD, L, A, H, or
  blank for "not marked". The dashboard says which cell it wrote, or why it
  couldn't (no row for that coach, no column for that date). Only that cell is
  written, so nothing typed elsewhere in the tab is overwritten. This needs
  steps 5 and 6 below.

The tab keeps its columns: DATE, CLASS, SECTION, SPORT TAUGHT,
DRILLS/ACTIVITY, COACH 1, COACH 2, SESSION STATUS, REMARKS. The script adds two
hidden columns: SESSION ID, which links each row to its session, and SYNC.
Leave both alone.

## Working in the sheet

- **New session:** add a row with at least DATE, CLASS, SECTION and SPORT
  TAUGHT. Until those four are filled, the row waits and the dashboard doesn't
  see it.
- **Record a session:** set SESSION STATUS to Done, Not Done, Cancelled,
  Postponed or Holiday. Blank means not recorded yet. A holiday never counts as
  missed.
- **REMARKS:** for a cancelled, not-done or postponed session this is the
  reason, which the school sees as "why". Keep it under 80 characters. For
  any other session it is a remark.
- **Delete a session:** delete its row, or clear it. If more than about one in
  ten sessions vanish at once, the dashboard keeps them and puts them back in
  the sheet, in case it was an accident.
- **Sort:** select the whole sheet first (click the corner box), then use
  Data > Sort range. If only some columns are sorted, rows get scrambled.
  The dashboard notices, keeps its sessions as they were, and puts them back.
- **Coaches** must exist in the dashboard (Coach Management) before their name
  is used. New coaches, statuses and activities from the dashboard are added
  to the Dropdown Options tab automatically.
- **A row the dashboard can't read** stays as you typed it, turns pink and gets
  a note saying why. Examples are an unknown coach, a sport the dashboard
  doesn't have (such as Cricket), or a date outside the programme. Fix it and
  it syncs. The **Live Sync Status** tab lists every such row.

The script also writes summary tabs whose names start with "Live": Weekly
Summary, Class Summary, Coaches, and Tournaments & Events. It never touches
your other tabs. In Coach Attendance it only writes the cells an admin marks in
the dashboard; marks typed in the sheet reach the dashboard within a minute.

The sheet holds KLUTCH's remarks and coach details. The dashboard's minute-by-
minute read needs "anyone with the link" set to **Viewer** (never Editor), so
keep the link inside the KLUTCH team; the dashboard keeps the sheet's ID on
the server and never shows it.

## How it works

1. An edit in the sheet runs the script (an "on edit" trigger). The script
   sends the rows that changed to `https://kltuch.vercel.app/api/sheet-import`.
2. It then fetches every session from `https://kltuch.vercel.app/api/sheet-export`
   and updates the rows that differ, adds new ones and removes deleted ones.
3. A change in the dashboard pings the script, which runs the same sync. This
   comes from `private.ping_sheet` in the database. A 15-minute timer also
   syncs as a safety net.

Both addresses answer only requests carrying the sheet's token.

## Set it up (about 10 minutes, once)

1. Open the session sheet. **Extensions > Apps Script**.
2. Replace the editor's contents with `KlutchSync.gs` from this folder. Save.
3. **Project Settings** (gear icon) **> Script properties > Add script property**,
   three times. Get the values by running this in the dashboard's folder:

   ```bash
   set -a && source .env.local && set +a && npx tsx scripts/connect-sheet.ts
   ```

   | Property | Value |
   | --- | --- |
   | `EXPORT_URL` | `https://kltuch.vercel.app/api/sheet-export` |
   | `EXPORT_TOKEN` | printed by the command |
   | `WEBHOOK_SECRET` | printed by the command |

4. Back in the editor, choose the `setup` function and press **Run**. Google asks
   for permission: the script calls the dashboard and edits this sheet. The
   first sync links every row to its session. The sheet's sessions are already
   in the dashboard, so nothing is doubled.
5. **Deploy > New deployment > Web app**. Execute as **Me**, who has access
   **Anyone**. Deploy and copy the web app URL (ending in `/exec`).
6. Connect the dashboard to it:

   ```bash
   set -a && source .env.local && set +a && npx tsx scripts/connect-sheet.ts "https://script.google.com/macros/s/…/exec"
   ```

Steps 1–4 already give two-way sync for sessions: edits in the sheet go
across at once, and dashboard changes arrive within 15 minutes. Steps 5–6 make
dashboard changes arrive within seconds, and are what attendance marked in the
dashboard needs.

**Updating the script later** (as on 2 Dec 2026, when attendance marking was
added): paste the new `KlutchSync.gs` over the old one and save, then
**Deploy > Manage deployments**, edit the web app (pencil), set **Version** to
**New version** and deploy. The address stays the same, so step 6 isn't needed
again.

`SHEETS_EXPORT_TOKEN` must be set in Vercel (Production). To stop the instant
updates from the dashboard: `npx tsx scripts/connect-sheet.ts --off`. To change
the token, set a new `SHEETS_EXPORT_TOKEN` in `.env.local` and Vercel, then
update `EXPORT_TOKEN` in the sheet.
