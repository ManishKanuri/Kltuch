// Runs the dashboard's pull of the session sheet once, from this computer
// (src/lib/sheet-pull.ts). The live dashboard does this by itself every minute;
// use this to see what a pull would change before it happens.
//
//   set -a && source .env.local && set +a && npx tsx scripts/pull-sheet.ts           # dry run
//   set -a && source .env.local && set +a && npx tsx scripts/pull-sheet.ts --apply

import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { pullSheet } from "../src/lib/sheet-pull";

async function main() {
  const apply = process.argv.includes("--apply");
  if (!process.env.SHEET_ID) throw new Error("Set SHEET_ID in .env.local first.");
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const result = await pullSheet(db, process.env.SHEET_ID, { dryRun: !apply });
  if (!result) return console.log("Another pull is running or just finished; try again in 20 seconds.");
  console.log(apply ? "Applied." : "Dry run (nothing changed). Add --apply to load it.");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
