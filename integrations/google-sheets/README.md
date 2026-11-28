# Google Sheet that updates itself

The dashboard keeps a set of **Live** tabs in a Google Sheet up to date:
Sessions, Weekly Summary, Class Summary, Coach Attendance, Coaches, and
Tournaments & Events, plus a Live Sync Status tab. Every change in the dashboard
refreshes them within a few seconds; a 15-minute timer re-syncs as a safety net.
The script only writes tabs whose names start with "Live", so your own tabs and
formulas are safe. Point formulas at the Live tabs if you want your existing
layout to fill itself in.

The Live Sessions tab includes KLUTCH's internal remarks, so share the sheet
with the KLUTCH team only, not the school.

## How it works

1. The dashboard's database pings the sheet's script after any change to
   sessions, attendance, coaches or events (`private.ping_sheet` in
   `supabase/migrations/20261127203000_dashboard_v2.sql`).
2. The script fetches `https://kltuch.vercel.app/api/sheet-export` with a token
   and rewrites the Live tabs.

## Set it up (about 10 minutes, once)

1. Open (or create) the Google Sheet. **Extensions > Apps Script**.
2. Replace the editor's contents with `KlutchSync.gs` from this folder. Save.
3. **Project Settings** (gear icon) **> Script properties > Add script property**,
   three times. Get the values by running, in the dashboard's folder:

   ```bash
   set -a && source .env.local && set +a && npx tsx scripts/connect-sheet.ts
   ```

   | Property | Value |
   | --- | --- |
   | `EXPORT_URL` | `https://kltuch.vercel.app/api/sheet-export` |
   | `EXPORT_TOKEN` | printed by the command |
   | `WEBHOOK_SECRET` | printed by the command |

4. Back in the editor, choose the `setup` function and press **Run**. Google asks
   for permission (the script reads the dashboard and edits this sheet). The
   Live tabs appear.
5. **Deploy > New deployment > Web app**. Execute as **Me**, who has access
   **Anyone**. Deploy and copy the web app URL (ending in `/exec`).
6. Connect the dashboard to it:

   ```bash
   set -a && source .env.local && set +a && npx tsx scripts/connect-sheet.ts "https://script.google.com/macros/s/…/exec"
   ```

Steps 1–4 already give a sheet that refreshes every 15 minutes; steps 5–6 make
it refresh within seconds of each change.

`SHEETS_EXPORT_TOKEN` must also be set in Vercel (Production) for the export
to answer. To stop the instant updates: `npx tsx scripts/connect-sheet.ts --off`.
To change the token, set a new `SHEETS_EXPORT_TOKEN` in `.env.local` and Vercel,
then update `EXPORT_TOKEN` in the sheet.
