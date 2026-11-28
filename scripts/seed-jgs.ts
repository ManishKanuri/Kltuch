// Loads the JGS PET programme: the school and its houses, the four coaches
// with their sports, the weekly timetable from the school's PDF, and the
// sessions for the first working period, each given a coach by sport. Safe to
// rerun: rows that already exist, and coach choices made in the app, are left
// alone.
//
//   set -a && source .env.local && set +a && npx tsx scripts/seed-jgs.ts
//
// With --reassign, every session nobody has reported yet gets its coach again
// by the by-sport rule (the same as "Assign by sport" on Coach Onboarding).

import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { addDays, isoWeekday } from "../src/lib/dates";
import type { Sport } from "../src/lib/types";
import { PERIODS, PROGRAMME, TIMETABLE, coachBySport, gradeOf, planSession } from "../src/lib/programme";
import { mapCoach } from "../src/lib/supabase/mappers";

// The school's houses, from the dashboard design; the admin can change them.
const HOUSES = ["Rohini", "Aryabhatta", "Bhaskara", "Insat"];

// The coaching team and their sports (confirmed by KLUTCH, November 2026).
const COACHES: { name: string; sport: Sport; joining_date: string }[] = [
  { name: "Sai", sport: "Football", joining_date: "2026-11-01" },
  { name: "Samatha", sport: "Volleyball", joining_date: "2026-11-01" },
  { name: "Kanna", sport: "Basketball", joining_date: "2026-11-14" },
  { name: "Sujatha", sport: "Basketball", joining_date: "2026-11-01" },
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
    if (existing.some((c) => c.name === coach.name)) continue;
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
  const coaches = (await must(db.from("coaches").select("*").eq("assigned_school_id", school.id))).map(mapCoach);

  // Timetable
  await must(
    db.from("timetable_slots").upsert(
      TIMETABLE.map((slot) => ({
        school_id: school.id,
        weekday: slot.weekday,
        period: slot.period,
        start_time: PERIODS[slot.period].start,
        end_time: PERIODS[slot.period].end,
        group_label: slot.group,
        grade: gradeOf(slot.group),
      })),
      { onConflict: "school_id,weekday,period,group_label", ignoreDuplicates: true }
    ).select("id")
  );
  const slots = await must(db.from("timetable_slots").select("*").eq("school_id", school.id));
  console.log(`timetable: ${slots.length} weekly slots`);

  // Sessions for the first working period
  const timetable = slots.map((s) => ({ weekday: s.weekday, period: s.period, groupLabel: s.group_label }));
  const rows: Database["public"]["Tables"]["pet_sessions"]["Insert"][] = [];
  for (let date: string = PROGRAMME.startDate; date <= PROGRAMME.firstLoadEnd; date = addDays(date, 1)) {
    for (const slot of slots.filter((s) => s.weekday === isoWeekday(date))) {
      const plan = planSession(date, { period: slot.period, group: slot.group_label, startTime: slot.start_time, endTime: slot.end_time });
      if (!plan) continue;
      rows.push({
        code: plan.code,
        school_id: school.id,
        slot_id: slot.id,
        date,
        period: plan.period,
        start_time: plan.startTime,
        end_time: plan.endTime,
        group_label: plan.groupLabel,
        grade: plan.grade,
        teaching_week: plan.teachingWeek,
        block: plan.block,
        week_in_block: plan.weekInBlock,
        sport: plan.sport,
        curriculum_code: plan.curriculumCode,
        lesson: plan.lesson,
        coach_id: coachBySport(plan, timetable, coaches),
      });
    }
  }
  let added = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const made = await must(
      db.from("pet_sessions").upsert(rows.slice(i, i + 500), { onConflict: "code", ignoreDuplicates: true }).select("id")
    );
    added += made.length;
  }
  console.log(`sessions ${PROGRAMME.startDate} to ${PROGRAMME.firstLoadEnd}: ${rows.length} planned, ${added} added`);

  // Coaches for sessions that have none (or, with --reassign, for every
  // session not reported yet), by sport.
  const reassign = process.argv.includes("--reassign");
  const sessions = await must(db.from("pet_sessions").select("*").eq("school_id", school.id).eq("status", "Not reported"));
  const byCoach = new Map<string | null, string[]>();
  for (const s of sessions) {
    if (s.coach_id && !reassign) continue;
    const coachId = coachBySport(
      { date: s.date, block: s.block, sport: s.sport as Sport | null, groupLabel: s.group_label, period: s.period },
      timetable,
      coaches
    );
    if (coachId === s.coach_id) continue;
    byCoach.set(coachId, [...(byCoach.get(coachId) ?? []), s.id]);
  }
  let changed = 0;
  for (const [coachId, ids] of byCoach) {
    for (let i = 0; i < ids.length; i += 100) {
      const made = await must(
        db.from("pet_sessions").update({ coach_id: coachId }).in("id", ids.slice(i, i + 100)).select("id")
      );
      changed += made.length;
    }
  }
  console.log(`coaches by sport: ${changed} session${changed === 1 ? "" : "s"} given a coach`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
