// Sets up the JGS PET programme's school, houses and coaches. Safe to rerun:
// rows that already exist are left alone, apart from each listed coach's sport.
//
//   set -a && source .env.local && set +a && npx tsx scripts/seed-jgs.ts
//
// Sessions are not loaded here any more: since 29 Nov 2026 the KLUTCH session
// sheet (Google Sheets) is the plan, and its sessions come in through the sheet
// sync (integrations/google-sheets) or scripts/import-sheet.ts.

import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import type { Sport } from "../src/lib/types";
import { PROGRAMME } from "../src/lib/programme";

// The school's houses, from the dashboard design; the admin can change them.
const HOUSES = ["Rohini", "Aryabhatta", "Bhaskara", "Insat"];

// The coaching team and their sports, as the session sheet has them (Nov 2026):
// basketball led by Vinay, Satish or Kanna with Sujatha; volleyball led by
// Samatha with Sai. Joining dates are from the design deck's Onboarding page.
const COACHES: { name: string; sport: Sport; joining_date: string | null }[] = [
  { name: "Sai", sport: "Volleyball", joining_date: "2026-11-01" },
  { name: "Samatha", sport: "Volleyball", joining_date: "2026-11-01" },
  { name: "Kanna", sport: "Basketball", joining_date: "2026-11-14" },
  { name: "Sujatha", sport: "Basketball", joining_date: "2026-11-01" },
  { name: "Vinay", sport: "Basketball", joining_date: null },
  { name: "Satish", sport: "Basketball", joining_date: null },
];

const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

async function must<T>(query: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  if (data === null) throw new Error("no data returned");
  return data;
}

async function main() {
  // School
  let school = (await must(db.from("schools").select("*").eq("name", PROGRAMME.schoolName)))[0];
  if (!school) {
    school = await must(
      db
        .from("schools")
        .insert({ name: PROGRAMME.schoolName, address: "Mallapur, Hyderabad", contact_person: "To be confirmed" })
        .select("*")
        .single()
    );
    console.log("added the school");
  }

  if (!school.houses.length) {
    await must(db.from("schools").update({ houses: HOUSES }).eq("id", school.id).select("id"));
    console.log(`added the houses: ${HOUSES.join(", ")}`);
  }

  // Coaches. The first version of this script added "Coach 1" to "Coach 4";
  // those placeholders become the real coaches, in the same order.
  const existing = await must(db.from("coaches").select("*").eq("assigned_school_id", school.id));
  for (const [i, coach] of COACHES.entries()) {
    const found = existing.find((c) => c.name === coach.name);
    if (found) {
      if (found.sport !== coach.sport) {
        await must(db.from("coaches").update({ sport: coach.sport }).eq("id", found.id).select("id"));
        console.log(`${coach.name} now coaches ${coach.sport}`);
      }
      continue;
    }
    const placeholder = existing.find((c) => c.name === `Coach ${i + 1}`);
    if (placeholder) {
      await must(db.from("coaches").update(coach).eq("id", placeholder.id).select("id"));
      console.log(`renamed ${placeholder.name} to ${coach.name}`);
    } else {
      await must(
        db.from("coaches").insert({ ...coach, phone: "", assigned_school_id: school.id, status: "Active" }).select("id")
      );
      console.log(`added ${coach.name}`);
    }
  }
  console.log(`coaches: ${COACHES.map((c) => `${c.name} (${c.sport})`).join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
