// The session sheet's other tabs, read with the rest every minute
// (src/lib/sheet-pull.ts). The sheet is the only place they're entered, so the
// dashboard copies them as they stand: rows that change are written, rows that
// go are removed.
//   - Assessments(600m), and any other tab whose name starts "Assessment": one
//     row per class section, with the average time and the students timed.
//   - Tournament Backend: one row per inter-house contest, winner to fourth.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import type { PullProblem } from "./sheet-pull";

type Db = SupabaseClient<Database>;
type AssessmentInsert = Database["public"]["Tables"]["class_assessments"]["Insert"];
type ResultInsert = Database["public"]["Tables"]["house_results"]["Insert"];

export const ASSESSMENT_TAB_PREFIX = "assessment";
export const TOURNAMENT_TAB = "Tournament Backend";

const header = (text: string) => text.trim().toUpperCase().replace(/\s+/g, " ");
const clean = (text: string | undefined) => (text ?? "").trim().replace(/\s+/g, " ");

/** "02:46", "2:46.5" or "1:02:46" -> seconds; null when it isn't a time. */
export function sheetSeconds(text: string): number | null {
  const m = text.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2}(?:\.\d+)?)$/);
  if (!m) return null;
  const seconds = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return Number(m[3]) < 60 && seconds > 0 ? Math.round(seconds * 10) / 10 : null;
}

// ---------- Assessments ----------

/** A tab's rows; `name` is the tab's own name ("Assessments(600m)"), for messages. */
export function readAssessments(rows: string[][], name: string, problems: PullProblem[]): Omit<AssessmentInsert, "school_id">[] {
  const tab = name.trim();
  const at = rows.findIndex((r) => r.some((c) => header(c) === "CLASS") && r.some((c) => header(c) === "SECTION"));
  if (at < 0) {
    problems.push({ tab, row: null, message: "The tab has lost its Class and Section headings, so it wasn't read." });
    return [];
  }
  const heads = rows[at].map(header);
  const col = (test: (h: string) => boolean) => heads.findIndex(test);
  const c = {
    grade: col((h) => h === "CLASS"),
    section: col((h) => h === "SECTION"),
    assessment: col((h) => h === "ASSESSMENT"),
    time: col((h) => h.startsWith("AVERAGE")),
    status: col((h) => h === "STATUS"),
    students: col((h) => h.startsWith("STUDENTS")),
    remarks: col((h) => h.startsWith("REMARK")),
  };
  if (c.time < 0) {
    problems.push({ tab, row: at + 1, message: "The tab has lost its Average Time column, so it wasn't read." });
    return [];
  }
  // A row without its own Assessment takes the tab's: "Assessments(600m)" -> "600m".
  const fallback = /\(([^)]+)\)/.exec(tab)?.[1]?.trim() || tab;

  const out: Omit<AssessmentInsert, "school_id">[] = [];
  const seen = new Set<string>();
  for (let i = at + 1; i < rows.length; i++) {
    const r = rows[i];
    const cell = (k: number) => (k < 0 ? "" : clean(r[k]));
    if (!r.some((x) => x.trim())) continue;
    const row = i + 1;
    const grade = Number(cell(c.grade));
    const section = cell(c.section).toUpperCase();
    if (!Number.isInteger(grade) || grade < 1 || grade > 12 || !/^[A-Z0-9]{1,8}$/.test(section)) {
      problems.push({ tab, row, message: `"${cell(c.grade)} ${cell(c.section)}" isn't a class and section, such as 9 and A.` });
      continue;
    }
    const assessment = (cell(c.assessment) || fallback).slice(0, 80);
    const key = `${assessment}|${grade}|${section}`;
    if (seen.has(key)) {
      problems.push({ tab, row, message: `${grade}${section} is listed twice for ${assessment}; the first row counts.` });
      continue;
    }
    seen.add(key);
    const timeText = cell(c.time);
    const seconds = timeText ? sheetSeconds(timeText) : null;
    if (timeText && seconds === null) problems.push({ tab, row, message: `${grade}${section}: "${timeText}" isn't a time. Write it as mm:ss, such as 03:05.` });
    const studentsText = cell(c.students);
    const students = /^\d+$/.test(studentsText) ? Number(studentsText) : null;
    if (studentsText && students === null) problems.push({ tab, row, message: `${grade}${section}: "${studentsText}" isn't a number of students.` });
    // Completed means a time was recorded, whatever the Status cell says.
    out.push({
      assessment,
      grade,
      section,
      status: seconds !== null ? "Completed" : "Not Completed",
      avg_seconds: seconds,
      students_assessed: students,
      remarks: cell(c.remarks).slice(0, 500) || null,
      sheet_row: row,
    });
  }
  return out;
}

// ---------- Tournament Backend ----------

/**
 * The tab's contests; house names are matched to the school's houses ("insat"
 * -> "Insat"). `sheetDate` reads a date as the sheet shows it (sheet-pull.ts).
 */
export function readHouseResults(
  rows: string[][],
  houses: string[],
  sheetDate: (text: string) => string | null,
  problems: PullProblem[]
): Omit<ResultInsert, "school_id">[] {
  const tab = TOURNAMENT_TAB;
  const at = rows.findIndex((r) => r.some((c) => header(c) === "SPORT") && r.some((c) => header(c) === "WINNER"));
  if (at < 0) {
    problems.push({ tab, row: null, message: "The tab has lost its SPORT and WINNER headings, so the house results weren't read." });
    return [];
  }
  const heads = rows[at].map(header);
  const col = (...names: string[]) => heads.findIndex((h) => names.includes(h));
  const c = {
    sport: col("SPORT"),
    category: col("CATEGORY"),
    division: col("EVENT / DIVISION", "EVENT/DIVISION", "EVENT", "DIVISION"),
    date: col("DATE"),
    winner: col("WINNER"),
    runnerUp: col("RUNNER-UP", "RUNNER UP"),
    third: col("THIRD PLACE", "THIRD"),
    fourth: col("FOURTH PLACE", "FOURTH"),
    winnerScore: col("WINNER SCORE"),
    runnerUpScore: col("RUNNER-UP SCORE", "RUNNER UP SCORE"),
    remarks: col("REMARKS", "REMARK"),
  };
  const byName = new Map(houses.map((h) => [h.trim().toLowerCase(), h]));

  const out: Omit<ResultInsert, "school_id">[] = [];
  const seen = new Set<string>();
  for (let i = at + 1; i < rows.length; i++) {
    const r = rows[i];
    const cell = (k: number) => (k < 0 ? "" : clean(r[k]));
    const sport = cell(c.sport);
    if (!sport) continue;
    const row = i + 1;
    const category = cell(c.category).slice(0, 60);
    const division = cell(c.division).slice(0, 80);
    const key = `${sport}|${category}|${division}`.toLowerCase();
    if (seen.has(key)) {
      problems.push({ tab, row, message: `${[sport, category, division].filter(Boolean).join(", ")} is listed twice; the first row counts.` });
      continue;
    }
    seen.add(key);
    const house = (k: number, place: string) => {
      const text = cell(k);
      if (!text) return null;
      const known = byName.get(text.toLowerCase());
      if (!known) problems.push({ tab, row, message: `${place} "${text}" isn't one of the school's houses (${houses.join(", ")}).` });
      return (known ?? text).slice(0, 60);
    };
    const dateText = cell(c.date);
    const date = dateText ? sheetDate(dateText) : null;
    if (dateText && !date) problems.push({ tab, row, message: `"${dateText}" isn't a date.` });
    out.push({
      sport: sport.slice(0, 60),
      category,
      division,
      event_date: date,
      winner: house(c.winner, "Winner"),
      runner_up: house(c.runnerUp, "Runner-up"),
      third_place: house(c.third, "Third place"),
      fourth_place: house(c.fourth, "Fourth place"),
      winner_score: cell(c.winnerScore).slice(0, 30) || null,
      runner_up_score: cell(c.runnerUpScore).slice(0, 30) || null,
      remarks: cell(c.remarks).slice(0, 500) || null,
      sheet_row: row,
    });
  }
  return out;
}

// ---------- Writing ----------

/**
 * Makes the table match the sheet: inserts and updates the rows that differ,
 * deletes the ones the sheet no longer has. Returns how many rows changed.
 */
async function mirror<T extends Record<string, unknown>>(
  db: Db,
  table: "class_assessments" | "house_results",
  schoolId: string,
  wanted: T[],
  keyOf: (row: Record<string, unknown>) => string,
  dryRun: boolean
): Promise<number> {
  const { data: existing, error } = await db.from(table).select("*").eq("school_id", schoolId);
  if (error) throw error;
  const have = new Map((existing ?? []).map((row) => [keyOf(row as Record<string, unknown>), row as Record<string, unknown>]));
  const same = (a: unknown, b: unknown) => (a === null || a === undefined ? b === null || b === undefined : b !== null && b !== undefined && String(a) === String(b));
  const upserts = wanted.filter((row) => {
    const old = have.get(keyOf(row));
    return !old || Object.keys(row).some((k) => !same(row[k], old[k]));
  });
  const wantedKeys = new Set(wanted.map(keyOf));
  const removals = [...have].filter(([k]) => !wantedKeys.has(k)).map(([, row]) => row.id as string);
  if (!dryRun) {
    if (upserts.length) {
      const onConflict = table === "class_assessments" ? "school_id,assessment,grade,section" : "school_id,sport,category,division";
      const { error: upsertError } = await db.from(table).upsert(upserts.map((row) => ({ ...row, school_id: schoolId })) as never, { onConflict });
      if (upsertError) throw upsertError;
    }
    if (removals.length) {
      const { error: deleteError } = await db.from(table).delete().in("id", removals);
      if (deleteError) throw deleteError;
    }
  }
  return upserts.length + removals.length;
}

export const syncAssessments = (db: Db, schoolId: string, rows: Omit<AssessmentInsert, "school_id">[], dryRun: boolean) =>
  mirror(db, "class_assessments", schoolId, rows, (r) => `${r.assessment}|${r.grade}|${r.section}`, dryRun);

export const syncHouseResults = (db: Db, schoolId: string, rows: Omit<ResultInsert, "school_id">[], dryRun: boolean) =>
  mirror(db, "house_results", schoolId, rows, (r) => `${r.sport}|${r.category}|${r.division}`.toLowerCase(), dryRun);
