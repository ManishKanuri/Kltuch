// Connects the dashboard to the Google Sheet (integrations/google-sheets).
//
//   npx tsx scripts/connect-sheet.ts                 prints the three values for the
//                                                    sheet's Script properties
//   npx tsx scripts/connect-sheet.ts <web-app-url>   makes every dashboard change
//                                                    ping the sheet's script
//   npx tsx scripts/connect-sheet.ts --off           stops the pings
//
// Run with the env loaded: set -a && source .env.local && set +a && npx tsx …
// Needs SHEETS_EXPORT_TOKEN, SHEETS_WEBHOOK_SECRET (created on first run) and,
// to connect, SUPABASE_ACCESS_TOKEN.

import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";

const PROJECT = "zdwbgdfccpqjifljxqto";
const EXPORT_URL = "https://kltuch.vercel.app/api/sheet-export";

async function sql(query: string) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`Supabase refused the change: ${res.status} ${await res.text()}`);
  return res.json();
}

async function main() {
  const arg = process.argv[2];
  let secret = process.env.SHEETS_WEBHOOK_SECRET;
  if (!secret) {
    secret = randomBytes(24).toString("hex");
    appendFileSync(".env.local", `SHEETS_WEBHOOK_SECRET=${secret}\n`);
    console.log("Created SHEETS_WEBHOOK_SECRET in .env.local.");
  }

  if (!arg) {
    if (!process.env.SHEETS_EXPORT_TOKEN) throw new Error("SHEETS_EXPORT_TOKEN is missing from .env.local.");
    console.log("Paste these into the sheet's Apps Script > Project Settings > Script properties:\n");
    console.log(`EXPORT_URL      ${EXPORT_URL}`);
    console.log(`EXPORT_TOKEN    ${process.env.SHEETS_EXPORT_TOKEN}`);
    console.log(`WEBHOOK_SECRET  ${secret}`);
    return;
  }

  if (arg === "--off") {
    await sql("delete from private.sheet_sync where id = 1;");
    console.log("Dashboard changes no longer ping the sheet. Its 15-minute timer still syncs.");
    return;
  }

  // Both values are checked against a strict pattern, so they are safe to place in the SQL.
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(arg)) {
    throw new Error("That isn't an Apps Script web app address (https://script.google.com/macros/s/…/exec).");
  }
  if (!/^[a-f0-9]{48}$/.test(secret)) throw new Error("SHEETS_WEBHOOK_SECRET should be 48 hex characters.");
  await sql(
    `insert into private.sheet_sync (id, url, secret) values (1, '${arg}', '${secret}')
     on conflict (id) do update set url = excluded.url, secret = excluded.secret, updated_at = now();`
  );
  console.log("Connected: every change in the dashboard now refreshes the sheet within a few seconds.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
