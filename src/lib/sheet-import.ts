// Applies edits made in the session sheet to the dashboard (server only; it
// writes with the secret key). Used by /api/sheet-import, which the sheet's
// script calls; by the dashboard's own pull of the sheet (sheet-pull.ts); and
// by scripts/import-sheet.ts for the first load.
//
// Each row the script sends is one the sheet changed since the last sync:
//   - a row with a SESSION ID updates that session;
//   - a row without one becomes a session: it takes over an unlinked session
//     on the same date for the same class if there is one (so loading the
//     sheet twice never doubles sessions), otherwise a new session is created;
//   - a dashboard session whose row is gone from the sheet (and that existed
//     at the last sync) is deleted, unless too many vanish at once.
// Rows that can't be read are reported back with the reason and left alone.

import type { SupabaseClient } from "@supabase/supabase-js";
import { PROGRAMME, blockOf, teachingWeek, weekInBlock } from "./programme";
import { groupFrom, isIsoDate, parseSport, parseStatus, remarksAreReason } from "./sheet";
import { SPORTS, type SessionStatus } from "./types";
import type { Database } from "./supabase/database.types";

type Db = SupabaseClient<Database>;
type SessionRow = Database["public"]["Tables"]["pet_sessions"]["Row"];
type SessionInsert = Database["public"]["Tables"]["pet_sessions"]["Insert"];
type SessionUpdate = Database["public"]["Tables"]["pet_sessions"]["Update"];

/** A row as the sheet's script sends it: every cell as text, plus its row number. */
export interface IncomingRow {
  row: number;
  id: string;
  date: string;
  grade: string;
  section: string;
  sport: string;
  activity: string;
  coach1: string;
  coach2: string;
  status: string;
  remarks: string;
  /** Additional PET Sessions; left out by senders that don't know the column, which leaves it as it is. */
  additional?: string;
}

export interface ImportRequest {
  rows: IncomingRow[];
  /** Every SESSION ID still in the sheet, changed or not. */
  presentIds: string[];
  /** When the sheet last took the dashboard's sessions (the export's asOf); null on the first sync. */
  lastSyncedAt: string | null;
  dryRun?: boolean;
}

export interface ImportResult {
  updated: number;
  created: { row: number; id: string }[]; // new sessions, and rows that took over an unlinked session
  deleted: number;
  waiting: number[]; // new rows not filled in enough yet; left alone
  errors: { row: number; message: string }[];
  warnings: string[];
}

// Safety nets. A sort or clear that drops many rows at once never empties the
// dashboard, and sorting only some of the sheet's columns (which scrambles which
// row belongs to which session) never rewrites the dashboard: the sheet gets
// the dashboard's rows back instead.
const MAX_DELETES = (total: number) => Math.max(10, Math.ceil(total * 0.1));
const MAX_MOVES = 60; // more than a week of sessions changing date or class in one go

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
const UUID = /^[0-9a-f-]{36}$/i;

interface Wanted {
  date: string;
  grade: number | null;
  group_label: string;
  teaching_week: number;
  block: number;
  week_in_block: number;
  sport: Database["public"]["Enums"]["sport"];
  activity: string | null;
  coach_id: string | null;
  assistant_coach_id: string | null;
  status: SessionStatus;
  reason: string | null | undefined; // undefined: leave as it is
  remarks: string | null | undefined;
  additional_sessions: string | null | undefined;
}

export interface ImportOptions {
  /** Remove every session the rows don't name (the first load). */
  replaceAll?: boolean;
  /** Remove exactly these sessions (the pull: rows gone from the sheet since it last looked). */
  remove?: string[];
}

export async function importSheet(db: Db, request: ImportRequest, options: ImportOptions = {}): Promise<ImportResult> {
  const result: ImportResult = { updated: 0, created: [], deleted: 0, waiting: [], errors: [], warnings: [] };

  const { data: school, error: schoolError } = await db.from("schools").select("id").eq("name", PROGRAMME.schoolName).single();
  if (schoolError || !school) throw new Error("The programme's school isn't in the database.");

  const [{ data: coachRows, error: coachError }, sessions] = await Promise.all([
    db.from("coaches").select("id, name, full_name").eq("assigned_school_id", school.id),
    allSessions(db, school.id),
  ]);
  if (coachError) throw coachError;

  // The sheet uses short names (Kanna); a full name (Tholla Kannarao) works too.
  const coachByName = new Map<string, string>();
  for (const c of coachRows ?? [])
    for (const n of [c.name, c.full_name]) if (n && !coachByName.has(n.trim().toLowerCase())) coachByName.set(n.trim().toLowerCase(), c.id);
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const claimed = new Set(request.presentIds.filter((id) => byId.has(id)));
  const seen = new Set<string>();

  const updates: { id: string; patch: SessionUpdate; moved?: boolean }[] = [];
  const inserts: { row: number; insert: SessionInsert }[] = [];
  const touched = new Set<string>();

  for (const raw of request.rows) {
    let id = UUID.test(str(raw.id)) ? str(raw.id) : "";
    if (id && seen.has(id)) id = ""; // the same ID twice: the later row is a copy, so a new session
    if (id) seen.add(id);

    const filled = [raw.date, raw.sport].every((v) => str(v)) && (str(raw.section) || str(raw.grade));
    if (!filled) {
      if (!id) {
        if ([raw.date, raw.grade, raw.section, raw.sport, raw.activity, raw.coach1, raw.coach2, raw.status, raw.remarks].some((v) => str(v)))
          result.waiting.push(raw.row);
        continue;
      }
      result.errors.push({ row: raw.row, message: "DATE, CLASS, SECTION and SPORT TAUGHT are all needed." });
      continue;
    }

    const wanted = readRow(raw, coachByName);
    if (typeof wanted === "string") {
      result.errors.push({ row: raw.row, message: wanted });
      continue;
    }

    if (id) {
      const current = byId.get(id);
      if (!current) continue; // deleted in the dashboard since; the sheet drops the row on its next sync
      touched.add(id);
      const patch = diff(current, wanted);
      if (Object.keys(patch).length) updates.push({ id, patch, moved: "date" in patch || "group_label" in patch });
      continue;
    }

    // No ID yet: take over an unlinked session for the same class that day, or create one.
    const match = sessions.find(
      (s) => s.date === wanted.date && s.group_label === wanted.group_label && !claimed.has(s.id) && !touched.has(s.id)
    );
    if (match) {
      claimed.add(match.id);
      touched.add(match.id);
      const patch = diff(match, wanted);
      if (Object.keys(patch).length) updates.push({ id: match.id, patch });
      result.created.push({ row: raw.row, id: match.id });
      continue;
    }
    inserts.push({ row: raw.row, insert: newSession(school.id, wanted) });
  }

  // Rows scrambled by a partial sort can't be trusted at all, so nothing from
  // this sync is applied and the sheet gets the dashboard's rows back.
  const moved = updates.filter((u) => u.moved).length;
  if (moved > MAX_MOVES) {
    return {
      updated: 0,
      created: [],
      deleted: 0,
      waiting: [],
      errors: [],
      warnings: [
        `${moved} sessions changed date or class at once, which looks like part of the sheet was sorted on its own. ` +
          "The dashboard kept its sessions as they were, and the sheet gets them back. To sort, select the whole sheet first.",
      ],
    };
  }

  // Sessions whose rows have gone from the sheet.
  let doomed: SessionRow[] = [];
  if (options.replaceAll) {
    doomed = sessions.filter((s) => !touched.has(s.id) && !claimed.has(s.id));
    const recorded = doomed.filter((s) => s.status !== "Not reported");
    if (recorded.length) throw new Error(`${recorded.length} recorded sessions aren't in the sheet; nothing was changed.`);
  } else if (options.remove) {
    const gone = new Set(options.remove);
    doomed = sessions.filter((s) => gone.has(s.id) && !touched.has(s.id));
    if (doomed.length > MAX_DELETES(sessions.length)) {
      result.warnings.push(
        `${doomed.length} sessions disappeared from the sheet at once, so the dashboard kept them. ` +
          "If they should go, delete them in Session Management, or put the rows back in the sheet."
      );
      doomed = [];
    }
  } else if (request.lastSyncedAt) {
    const present = new Set(request.presentIds);
    const since = Date.parse(request.lastSyncedAt);
    doomed = sessions.filter((s) => !present.has(s.id) && !touched.has(s.id) && Date.parse(s.created_at) <= since);
    if (doomed.length > MAX_DELETES(sessions.length)) {
      result.warnings.push(
        `${doomed.length} sessions disappeared from the sheet at once, so the dashboard kept them and the sheet gets them back. ` +
          "To delete sessions, delete a few rows at a time."
      );
      doomed = [];
    }
  }

  // Codes stay unique: JGS-20261102-8G, then -2, -3 for a second session that day.
  const codes = new Set(sessions.map((s) => s.code));
  for (const i of inserts) {
    const base = `${PROGRAMME.code}-${i.insert.date.replace(/-/g, "")}-${i.insert.group_label.replace(/[^A-Za-z0-9]/g, "")}`;
    let code = base;
    for (let n = 2; codes.has(code); n++) code = `${base}-${n}`;
    codes.add(code);
    i.insert.code = code;
  }

  if (request.dryRun) {
    result.updated = updates.length;
    result.deleted = doomed.length;
    result.created.push(...inserts.map((i) => ({ row: i.row, id: "(new)" })));
    return result;
  }

  for (const batch of chunks(updates, 8)) {
    const outcomes = await Promise.all(batch.map((u) => db.from("pet_sessions").update(u.patch).eq("id", u.id).select("id")));
    outcomes.forEach((o, k) => {
      if (o.error || !o.data?.length) result.errors.push({ row: rowOf(request.rows, batch[k].id, result.created), message: "The dashboard couldn't save this row." });
      else result.updated += 1;
    });
  }
  for (const batch of chunks(inserts, 200)) {
    const { data, error } = await db.from("pet_sessions").insert(batch.map((i) => i.insert)).select("id, code");
    if (error || !data) {
      batch.forEach((i) => result.errors.push({ row: i.row, message: "The dashboard couldn't add this session." }));
      continue;
    }
    const idByCode = new Map(data.map((d) => [d.code, d.id]));
    batch.forEach((i) => result.created.push({ row: i.row, id: idByCode.get(i.insert.code)! }));
  }
  for (const batch of chunks(doomed, 100)) {
    const { error, count } = await db.from("pet_sessions").delete({ count: "exact" }).in("id", batch.map((s) => s.id));
    if (error) result.warnings.push("Some sessions removed from the sheet couldn't be deleted from the dashboard.");
    else result.deleted += count ?? 0;
  }
  return result;
}

/** The session a sheet row describes, or why it can't be read. */
function readRow(raw: IncomingRow, coachByName: Map<string, string>): Wanted | string {
  const date = str(raw.date);
  if (!isIsoDate(date)) return `"${date}" isn't a date.`;
  const week = teachingWeek(date);
  if (!week) return "The date is outside the programme (2 Nov 2026 to 17 Apr 2027).";

  const group = groupFrom(str(raw.grade), str(raw.section));
  if (!group) return "CLASS and SECTION don't name a class (for example 8 and G).";

  const sport = parseSport(str(raw.sport));
  if (!sport) return `"${str(raw.sport)}" isn't a sport in the dashboard yet (${SPORTS.join(", ")}).`;

  const status = parseStatus(str(raw.status));
  if (!status) return `"${str(raw.status)}" isn't a status. Use Done, Not Done, Cancelled, Postponed or Holiday, or leave it blank.`;

  const coach = (name: string): string | null | false => {
    if (!name) return null;
    return coachByName.get(name.toLowerCase()) ?? false;
  };
  const lead = coach(str(raw.coach1));
  if (lead === false) return `There's no coach called "${str(raw.coach1)}" in the dashboard. Add them in Coach Management first.`;
  const assistant = coach(str(raw.coach2));
  if (assistant === false) return `There's no coach called "${str(raw.coach2)}" in the dashboard. Add them in Coach Management first.`;

  const activity = str(raw.activity);
  if (activity.length > 80) return "DRILLS/ACTIVITY is over 80 characters.";
  const remarks = str(raw.remarks);
  const asReason = remarksAreReason(status);
  if (asReason && remarks.length > 80) return "For a cancelled, not-done or postponed session, keep REMARKS under 80 characters.";
  if (remarks.length > 1000) return "REMARKS is over 1,000 characters.";
  const additional = raw.additional === undefined ? undefined : str(raw.additional);
  if (additional && additional.length > 80) return "Additional PET Sessions is over 80 characters.";

  return {
    date,
    grade: group.grade,
    group_label: group.groupLabel,
    teaching_week: week,
    block: blockOf(week),
    week_in_block: weekInBlock(week),
    sport,
    activity: activity || null,
    coach_id: lead,
    assistant_coach_id: assistant,
    status,
    reason: asReason ? remarks || null : null,
    remarks: asReason ? undefined : remarks || null,
    additional_sessions: additional === undefined ? undefined : additional || null,
  };
}

/** Only the columns that change. */
function diff(current: SessionRow, wanted: Wanted): SessionUpdate {
  const patch: SessionUpdate = {};
  const fields = ["date", "grade", "group_label", "teaching_week", "block", "week_in_block", "sport", "activity", "coach_id", "assistant_coach_id", "status", "reason", "remarks", "additional_sessions"] as const;
  for (const f of fields) {
    const value = wanted[f];
    if (value === undefined) continue;
    if ((current[f] ?? null) !== (value ?? null)) (patch as Record<string, unknown>)[f] = value;
  }
  // A session that moves to another sport no longer follows its planned lesson.
  if (patch.sport) Object.assign(patch, { curriculum_code: null, lesson: null });
  return patch;
}

function newSession(schoolId: string, w: Wanted): SessionInsert {
  return {
    code: "", // set once all new codes are known
    school_id: schoolId,
    date: w.date,
    period: null,
    start_time: null,
    end_time: null,
    group_label: w.group_label,
    grade: w.grade,
    teaching_week: w.teaching_week,
    block: w.block,
    week_in_block: w.week_in_block,
    sport: w.sport,
    activity: w.activity,
    coach_id: w.coach_id,
    assistant_coach_id: w.assistant_coach_id,
    status: w.status,
    reason: w.reason ?? null,
    remarks: w.remarks ?? null,
    additional_sessions: w.additional_sessions ?? null,
  };
}

async function allSessions(db: Db, schoolId: string): Promise<SessionRow[]> {
  const rows: SessionRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("pet_sessions").select("*").eq("school_id", schoolId).order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function rowOf(rows: IncomingRow[], id: string, created: { row: number; id: string }[]) {
  return rows.find((r) => str(r.id) === id)?.row ?? created.find((c) => c.id === id)?.row ?? 0;
}
