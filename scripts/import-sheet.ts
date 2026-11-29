// Loads the KLUTCH session sheet into the dashboard, replacing the sessions
// that aren't in it (only ever unrecorded ones; it stops if a recorded session
// would go). Used once, when the sheet became the plan; afterwards the sheet's
// own script keeps both in step (integrations/google-sheets).
//
//   set -a && source .env.local && set +a && npx tsx scripts/import-sheet.ts rows.json           # dry run
//   set -a && source .env.local && set +a && npx tsx scripts/import-sheet.ts rows.json --apply
//
// rows.json: the Session Management rows as [{ row, id, date (yyyy-mm-dd), grade,
// section, sport, activity, coach1, coach2, status, remarks }].

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { importSheet, type IncomingRow } from "../src/lib/sheet-import";

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file) throw new Error("Give the rows file: npx tsx scripts/import-sheet.ts rows.json [--apply]");
  const rows: IncomingRow[] = JSON.parse(readFileSync(file, "utf8"));
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const apply = flag === "--apply";
  const result = await importSheet(db, { rows, presentIds: [], lastSyncedAt: null, dryRun: !apply }, { replaceAll: true });
  console.log(apply ? "Applied." : "Dry run (nothing changed). Add --apply to load it.");
  console.log(`rows: ${rows.length}`);
  console.log(`sessions updated: ${result.updated}`);
  console.log(`rows linked to an existing session or added: ${result.created.length} (new: ${result.created.filter((c) => c.id === "(new)").length || "see above"})`);
  console.log(`sessions removed (not in the sheet): ${result.deleted}`);
  if (result.waiting.length) console.log(`rows not filled in enough: ${result.waiting.join(", ")}`);
  for (const e of result.errors) console.log(`row ${e.row}: ${e.message}`);
  for (const w of result.warnings) console.log(`warning: ${w}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
