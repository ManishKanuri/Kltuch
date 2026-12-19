// The dashboard reads the KLUTCH session sheet itself (server only; it writes
// with the secret key).
//
// Every minute (a database schedule, supabase/migrations/20261202120000…) and
// whenever someone opens the dashboard, /api/sheet-pull downloads these tabs
// of the Google Sheet as CSV:
//   - Session Management: one row per session (src/lib/sheet.ts);
//   - Coach Attendance: a coach per row, a day per column, marked P, A, L, HD or H;
//   - Assessments(600m) and Tournament Backend (src/lib/sheet-tabs.ts).
// For sessions and attendance it compares the sheet with what it said at the
// last pull and applies only what changed in the sheet, so an edit made in the
// dashboard stays until someone changes that row in the sheet. The first pull
// loads everything. Assessments and house results are entered only in the
// sheet, so those tables are made to match it.
//
// The sheet has to stay viewable by anyone with the link (Viewer is enough).
// Its ID is SHEET_ID, a server-only setting that never reaches browsers.

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PROGRAMME } from "./programme";
import { SHEET_HEADERS, SHEET_TAB, groupFrom, isIsoDate } from "./sheet";
import { importSheet, type IncomingRow } from "./sheet-import";
import { ASSESSMENT_TAB_PREFIX, TOURNAMENT_TAB, readAssessments, readHouseResults, syncAssessments, syncHouseResults } from "./sheet-tabs";
import { workedDay, type AttendanceStatus } from "./types";
import type { Database, Json } from "./supabase/database.types";

type Db = SupabaseClient<Database>;
type SessionRow = Database["public"]["Tables"]["pet_sessions"]["Row"];

export const ATTENDANCE_TAB = "Coach Attendance";
/** The session tab's optional column of substitutions, added 30 Nov 2026. */
export const ADDITIONAL_HEADER = "ADDITIONAL PET SESSIONS";
const MIN_GAP_SECONDS = 20;
const KEEP_WARNINGS_MS = 24 * 60 * 60 * 1000;

export interface PullProblem {
  tab: string;
  row: number | null;
  message: string;
}

export interface PullResult {
  at: string;
  changed: boolean;
  sessions: { updated: number; created: number; deleted: number };
  attendance: { set: number; cleared: number };
  /** Rows changed in class_assessments and house_results (absent before 5 Dec 2026). */
  tabs?: { assessments: number; houseResults: number };
  /** Rows that couldn't be loaded; they load once they're fixed in the sheet. */
  problems: PullProblem[];
  /** One-off notices from the last day, such as removals held back. */
  warnings: { at: string; message: string }[];
  /** Why the sheet couldn't be read at all. */
  error?: string;
}

export interface PullStatus {
  pulledAt: string | null;
  changedAt: string | null;
  result: PullResult | null;
}

interface Snapshot {
  version: 1;
  sessions: Record<string, string>; // row key -> what the row said ("!" = didn't load, try again)
  attendance: Record<string, string>; // coachId|date -> status
}

/** A problem with the sheet as a whole, worded for the admin. */
export class PullError extends Error {}

// ---------- Reading the sheet ----------

const sheetUrl = (id: string) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}`;
const NOT_SHARED =
  "The dashboard can't open the session sheet. In Google Sheets choose Share, then under General access pick \"Anyone with the link\" as Viewer.";

async function download(url: string, kind: "page" | "csv"): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new PullError("Google Sheets didn't answer. The dashboard tries again in a minute.");
  }
  if (response.status === 404) throw new PullError("The session sheet wasn't found. Check SHEET_ID.");
  if (response.status === 401 || response.status === 403) throw new PullError(NOT_SHARED);
  if (!response.ok) throw new PullError(`Google Sheets answered ${response.status}. The dashboard tries again in a minute.`);
  // A sheet that isn't shared answers with Google's sign-in page.
  if (new URL(response.url).hostname === "accounts.google.com") throw new PullError(NOT_SHARED);
  if (kind === "csv" && !(response.headers.get("content-type") ?? "").includes("text/csv")) throw new PullError(NOT_SHARED);
  return response.text();
}

type Tabs = Map<string, { name: string; gid: string }>;

/** Each tab's name and gid, read from the sheet's public page; keyed by the name in lower case. */
async function tabIds(id: string): Promise<Tabs> {
  const html = await download(`${sheetUrl(id)}/htmlview`, "page");
  const tabs: Tabs = new Map();
  for (const m of html.matchAll(/\{name: "((?:[^"\\]|\\.)*)", pageUrl: "[^"]*?gid(?:=|\\x3d)(\d+)/g)) {
    const name = m[1].replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, "$1").trim();
    tabs.set(name.toLowerCase(), { name, gid: m[2] });
  }
  if (!tabs.size) throw new PullError(NOT_SHARED);
  return tabs;
}

async function readTab(id: string, tabs: Tabs, name: string): Promise<string[][] | null> {
  const tab = tabs.get(name.toLowerCase());
  if (tab === undefined) return null;
  return parseCsv(await download(`${sheetUrl(id)}/export?format=csv&gid=${tab.gid}`, "csv"));
}

/** RFC 4180 CSV: quoted fields may hold commas, quotes ("") and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

const fullYear = (text: string) => (text.length === 2 ? 2000 + Number(text) : Number(text));

/** The year that puts a day without one ("02 Nov") inside the programme. */
function programmeYear(month: number, day: number) {
  const first = Number(PROGRAMME.startDate.slice(0, 4));
  for (const year of [first, first + 1]) {
    const d = isoDate(year, month, day);
    if (d && d >= PROGRAMME.startDate && d <= PROGRAMME.endDate) return year;
  }
  return first;
}

/**
 * A date as the sheet shows it: "02 Nov 2026", "2-Nov-26", "Mon 02 Nov",
 * "2026-11-02" or "02/11/2026" (day first, as in India) -> "2026-11-02".
 */
export function sheetDate(text: string): string | null {
  const t = text.trim().replace(/^[A-Za-z]{3,9},?\s+(?=\d)/, ""); // a leading weekday
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = t.match(/^(\d{1,2})[\s\-/.]+([A-Za-z]{3,9})\.?(?:[\s\-/,]+(\d{4}|\d{2}))?$/);
  if (m) {
    const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
    if (!month) return null;
    const day = Number(m[1]);
    return isoDate(m[3] ? fullYear(m[3]) : programmeYear(month, day), month, day);
  }
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/);
  if (m) return isoDate(fullYear(m[3]), Number(m[2]), Number(m[1]));
  return null;
}

// ---------- Session Management ----------

interface SheetSession extends IncomingRow {
  key: string; // which session the row is, from one pull to the next
  sig: string; // what the row says
}

const header = (text: string) => text.trim().toUpperCase().replace(/\s+/g, " ");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The tab's rows. A row is known by its SESSION ID when the sheet's script has
 * added one, otherwise by its date and class (and which of that day's rows for
 * the class it is, for a class with two sessions in a day).
 */
export function readSessions(rows: string[][]): SheetSession[] {
  const at = rows.findIndex((r) => r.some((c) => header(c) === "DATE") && r.some((c) => header(c) === "CLASS"));
  if (at < 0) throw new PullError(`The ${SHEET_TAB} tab has lost its DATE and CLASS headings.`);
  const heads = rows[at].map(header);
  const missing = SHEET_HEADERS.filter((h) => !heads.includes(h));
  if (missing.length) throw new PullError(`The ${SHEET_TAB} tab has lost its ${missing.join(", ")} column${missing.length === 1 ? "" : "s"}.`);
  const col = Object.fromEntries(SHEET_HEADERS.map((h) => [h, heads.indexOf(h)])) as Record<(typeof SHEET_HEADERS)[number], number>;
  const idCol = heads.indexOf("SESSION ID");
  // Optional, since 30 Nov 2026: other classes the coaches also took that day (substitutions).
  const additionalCol = heads.indexOf(ADDITIONAL_HEADER);

  const out: SheetSession[] = [];
  const seen = new Map<string, number>();
  for (let i = at + 1; i < rows.length; i++) {
    const r = rows[i];
    const cell = (h: (typeof SHEET_HEADERS)[number]) => (r[col[h]] ?? "").trim();
    const values = SHEET_HEADERS.map(cell);
    const additional = additionalCol >= 0 ? (r[additionalCol] ?? "").trim() : "";
    if (!values.some(Boolean) && !additional) continue;
    const row = i + 1;
    const date = sheetDate(cell("DATE")) ?? cell("DATE"); // an unreadable date is reported by the import
    const rawId = idCol >= 0 ? (r[idCol] ?? "").trim() : "";
    const group = groupFrom(cell("CLASS"), cell("SECTION"));
    let key: string;
    if (UUID.test(rawId) && !seen.has(`id:${rawId}`)) {
      key = `id:${rawId}`;
      seen.set(key, 1);
    } else if (isIsoDate(date) && group) {
      const base = `${date}|${group.groupLabel}`;
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      key = `${base}|${n}`;
    } else key = `row:${row}`;
    out.push({
      row,
      id: UUID.test(rawId) ? rawId : "",
      date,
      grade: cell("CLASS"),
      section: cell("SECTION"),
      sport: cell("SPORT TAUGHT"),
      activity: cell("DRILLS/ACTIVITY"),
      coach1: cell("COACH 1"),
      coach2: cell("COACH 2"),
      status: cell("SESSION STATUS"),
      remarks: cell("REMARKS"),
      additional,
      key,
      sig: JSON.stringify([date, ...values.slice(1), additional]),
    });
  }
  return out;
}

// ---------- Coach Attendance ----------

const MARKS: Record<string, AttendanceStatus | null> = {
  P: "Present",
  PRESENT: "Present",
  A: "Absent",
  ABSENT: "Absent",
  L: "Leave",
  LEAVE: "Leave",
  HD: "Half Day",
  "HALF DAY": "Half Day",
  H: "Holiday",
  HOLIDAY: "Holiday",
  LT: "Late",
  LATE: "Late",
  "": null,
  "-": null,
  "—": null,
  "–": null,
  NA: null,
  "N/A": null,
};

/** coachId|date -> mark, from the tab's grid. */
export function readAttendance(rows: string[][], coachByName: Map<string, string>, problems: PullProblem[]): Map<string, AttendanceStatus> {
  const marks = new Map<string, AttendanceStatus>();
  const at = rows.findIndex((r) => header(r[0] ?? "").startsWith("COACH"));
  if (at < 0) {
    problems.push({ tab: ATTENDANCE_TAB, row: null, message: "The tab has lost its COACH NAME heading, so attendance wasn't read." });
    return marks;
  }
  const dates = rows[at].map((c, i) => (i === 0 ? null : sheetDate(c)));
  rows[at].forEach((c, i) => {
    if (i > 0 && c.trim() && !dates[i]) problems.push({ tab: ATTENDANCE_TAB, row: at + 1, message: `"${c.trim()}" in the heading row isn't a date.` });
  });
  for (let i = at + 1; i < rows.length; i++) {
    const name = (rows[i][0] ?? "").trim();
    if (!name || /holiday|note/i.test(name)) continue;
    const coachId = coachByName.get(name.toLowerCase());
    if (!coachId) {
      problems.push({ tab: ATTENDANCE_TAB, row: i + 1, message: `There's no coach called "${name}" in the dashboard. Add them in Coach Management first.` });
      continue;
    }
    const odd = new Set<string>();
    rows[i].forEach((c, k) => {
      const date = dates[k];
      if (!date) return;
      const text = c.trim().toUpperCase().replace(/\s+/g, " ");
      const mark = MARKS[text];
      if (mark === undefined) odd.add(c.trim());
      else if (mark) marks.set(`${coachId}|${date}`, mark);
    });
    if (odd.size)
      problems.push({
        tab: ATTENDANCE_TAB,
        row: i + 1,
        message: `${name}: ${[...odd].map((x) => `"${x}"`).join(", ")} ${odd.size === 1 ? "isn't a mark" : "aren't marks"}. Use P, A, L, HD or H.`,
      });
  }
  return marks;
}

// ---------- The pull ----------

const emptyResult = (at: string): PullResult => ({
  at,
  changed: false,
  sessions: { updated: 0, created: 0, deleted: 0 },
  attendance: { set: 0, cleared: 0 },
  problems: [],
  warnings: [],
});

/**
 * Reads the sheet and applies what changed. Returns null when another pull is
 * running or one finished in the last 20 seconds.
 */
export async function pullSheet(db: Db, sheetId: string, options: { dryRun?: boolean } = {}): Promise<PullResult | null> {
  const { data: claimed, error: claimError } = await db.rpc("sheet_pull_claim", { gap_seconds: options.dryRun ? 0 : MIN_GAP_SECONDS });
  if (claimError) throw claimError;
  const state = claimed?.[0];
  if (!state) return null;

  const now = new Date().toISOString();
  const previous = (state.result as unknown as PullResult | null) ?? null;
  const recentWarnings = (previous?.warnings ?? []).filter((w) => Date.now() - Date.parse(w.at) < KEEP_WARNINGS_MS);
  let result = emptyResult(now);
  let snapshot = (state.snapshot as unknown as Snapshot | null) ?? null;
  let hash = state.sheet_hash;

  try {
    const tabs = await tabIds(sheetId);
    const assessmentTabs = [...tabs.values()].filter((t) => t.name.toLowerCase().startsWith(ASSESSMENT_TAB_PREFIX)).map((t) => t.name);
    const [sessionCsv, attendanceCsv, tournamentCsv, ...assessmentCsvs] = await Promise.all([
      readTab(sheetId, tabs, SHEET_TAB),
      readTab(sheetId, tabs, ATTENDANCE_TAB),
      readTab(sheetId, tabs, TOURNAMENT_TAB),
      ...assessmentTabs.map((name) => readTab(sheetId, tabs, name)),
    ]);
    if (!sessionCsv) throw new PullError(`The session sheet has no tab called "${SHEET_TAB}".`);
    const extra: ExtraTabs = {
      tournament: tournamentCsv,
      assessments: assessmentTabs.map((name, i) => ({ name, rows: assessmentCsvs[i] ?? [] })),
    };

    const newHash = createHash("sha256").update(JSON.stringify([sessionCsv, attendanceCsv, extra])).digest("hex");
    const retry = snapshot ? Object.values(snapshot.sessions).includes("!") : true;
    if (snapshot && newHash === hash && !retry && !options.dryRun) {
      // Nothing changed in the sheet: keep the last result's rows to fix.
      result = { ...result, problems: previous?.problems ?? [], warnings: recentWarnings };
    } else {
      const applied = await apply(db, snapshot, sessionCsv, attendanceCsv, extra, result, options.dryRun === true);
      snapshot = applied;
      hash = newHash;
      result.warnings = [...result.warnings, ...recentWarnings.filter((w) => !result.warnings.some((x) => x.message === w.message))];
    }
  } catch (err) {
    result = {
      ...result,
      problems: previous?.problems ?? [],
      warnings: recentWarnings,
      error: err instanceof PullError ? err.message : "Something went wrong reading the sheet. The dashboard tries again in a minute.",
    };
    if (!(err instanceof PullError)) console.error("sheet-pull", err);
  }

  if (options.dryRun) {
    await db.from("sheet_pull_state").update({ started_at: null }).eq("id", 1);
    return result;
  }
  const { error: saveError } = await db
    .from("sheet_pull_state")
    .update({
      snapshot: snapshot as unknown as Json,
      sheet_hash: hash,
      started_at: null,
      pulled_at: new Date().toISOString(),
      ...(result.changed ? { changed_at: now } : {}),
      result: result as unknown as Json,
    })
    .eq("id", 1);
  if (saveError) throw saveError;
  return result;
}

interface ExtraTabs {
  tournament: string[][] | null;
  assessments: { name: string; rows: string[][] }[];
}

/** Applies the sheet's changes since the last pull; returns the new snapshot. */
async function apply(
  db: Db,
  snapshot: Snapshot | null,
  sessionCsv: string[][],
  attendanceCsv: string[][] | null,
  extra: ExtraTabs,
  result: PullResult,
  dryRun: boolean
): Promise<Snapshot> {
  const first = !snapshot;
  const { data: school, error: schoolError } = await db.from("schools").select("id, houses").eq("name", PROGRAMME.schoolName).single();
  if (schoolError || !school) throw new Error("The programme's school isn't in the database.");
  const [{ data: coachRows, error: coachError }, sessions] = await Promise.all([
    db.from("coaches").select("id, name, full_name").eq("assigned_school_id", school.id),
    allSessions(db, school.id),
  ]);
  if (coachError) throw coachError;
  const coachByName = new Map<string, string>();
  for (const c of coachRows ?? [])
    for (const n of [c.name, c.full_name]) if (n && !coachByName.has(n.trim().toLowerCase())) coachByName.set(n.trim().toLowerCase(), c.id);

  // ----- Sessions -----
  const rows = readSessions(sessionCsv);
  const byDay = new Map<string, SessionRow[]>();
  for (const s of sessions) {
    const k = `${s.date}|${s.group_label}`;
    byDay.set(k, [...(byDay.get(k) ?? []), s]);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const ids = new Set(sessions.map((s) => s.id));
  const sessionFor = (key: string): string | null => {
    if (key.startsWith("id:")) return ids.has(key.slice(3)) ? key.slice(3) : null;
    if (key.startsWith("row:")) return null;
    const [date, group, n] = key.split("|");
    return byDay.get(`${date}|${group}`)?.[Number(n) - 1]?.id ?? null;
  };

  const present = rows.map((r) => sessionFor(r.key)).filter((id): id is string => !!id);
  const presentSet = new Set(present);
  const changed = rows.filter((r) => first || snapshot.sessions[r.key] !== r.sig);
  let remove: string[] = [];
  if (first) {
    // The first pull makes the dashboard match the sheet: sessions it doesn't
    // list go, unless they've been recorded.
    const unlisted = sessions.filter((s) => !presentSet.has(s.id));
    remove = unlisted.filter((s) => s.status === "Not reported").map((s) => s.id);
    const kept = unlisted.length - remove.length;
    if (kept)
      result.warnings.push({ at: result.at, message: `${kept} recorded session${kept === 1 ? " isn't" : "s aren't"} in the sheet, so the dashboard kept ${kept === 1 ? "it" : "them"}.` });
  } else {
    const keys = new Set(rows.map((r) => r.key));
    remove = Object.keys(snapshot.sessions)
      .filter((k) => !keys.has(k))
      .map(sessionFor)
      .filter((id): id is string => !!id && !presentSet.has(id));
  }

  const failed = new Set<number>();
  if (changed.length || remove.length) {
    const outcome = await importSheet(db, { rows: changed.map((r) => ({ ...r, id: sessionFor(r.key) ?? "" })), presentIds: present, lastSyncedAt: null, dryRun }, { remove });
    result.sessions = { updated: outcome.updated, created: outcome.created.filter((c) => !ids.has(c.id)).length, deleted: outcome.deleted };
    for (const e of outcome.errors) {
      failed.add(e.row);
      result.problems.push({ tab: SHEET_TAB, row: e.row, message: e.message });
    }
    for (const row of outcome.waiting) failed.add(row);
    for (const w of outcome.warnings) result.warnings.push({ at: result.at, message: w });
  }
  const nextSessions: Record<string, string> = {};
  for (const r of rows) nextSessions[r.key] = failed.has(r.row) ? "!" : r.sig;

  // ----- Coach attendance -----
  let nextAttendance: Record<string, string> = snapshot?.attendance ?? {};
  if (!attendanceCsv) {
    if (!first) result.problems.push({ tab: ATTENDANCE_TAB, row: null, message: `The sheet has no tab called "${ATTENDANCE_TAB}", so attendance wasn't read.` });
  } else {
    const marks = readAttendance(attendanceCsv, coachByName, result.problems);
    const coachIds = (coachRows ?? []).map((c) => c.id);
    const existing = new Map<string, { id: string; status: string }>();
    for (let from = 0; coachIds.length; from += 1000) {
      const { data, error } = await db.from("coach_attendance").select("id, coach_id, date, status").in("coach_id", coachIds).order("id").range(from, from + 999);
      if (error) throw error;
      for (const a of data ?? []) existing.set(`${a.coach_id}|${a.date}`, { id: a.id, status: a.status });
      if (!data || data.length < 1000) break;
    }
    const previous = snapshot?.attendance ?? {};
    const set = [...marks].filter(([k, mark]) => (first || previous[k] !== mark) && existing.get(k)?.status !== mark);
    const cleared = first ? [] : Object.keys(previous).filter((k) => !marks.has(k) && existing.has(k));
    if (!dryRun) {
      for (let i = 0; i < set.length; i += 500) {
        const batch = set.slice(i, i + 500).map(([k, status]) => {
          const [coach_id, date] = k.split("|");
          return { coach_id, date, status, present: workedDay(status) };
        });
        const { error } = await db.from("coach_attendance").upsert(batch, { onConflict: "coach_id,date" });
        if (error) throw error;
      }
      for (let i = 0; i < cleared.length; i += 200) {
        const { error } = await db.from("coach_attendance").delete().in("id", cleared.slice(i, i + 200).map((k) => existing.get(k)!.id));
        if (error) throw error;
      }
    }
    result.attendance = { set: set.length, cleared: cleared.length };
    nextAttendance = Object.fromEntries(marks);
  }

  // ----- Assessments and house results: the tables match the sheet -----
  // A missing tab leaves its table as it was, in case the tab is only being renamed.
  const assessments = extra.assessments.length
    ? await syncAssessments(db, school.id, extra.assessments.flatMap((t) => readAssessments(t.rows, t.name, result.problems)), dryRun)
    : 0;
  const houseResults = extra.tournament
    ? await syncHouseResults(db, school.id, readHouseResults(extra.tournament, school.houses ?? [], sheetDate, result.problems), dryRun)
    : 0;
  result.tabs = { assessments, houseResults };

  result.changed =
    result.sessions.updated + result.sessions.created + result.sessions.deleted + result.attendance.set + result.attendance.cleared + assessments + houseResults > 0;
  return { version: 1, sessions: nextSessions, attendance: nextAttendance };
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

/** When the sheet was last read, and what couldn't be loaded. */
export async function pullStatus(db: Db): Promise<PullStatus> {
  const { data, error } = await db.from("sheet_pull_state").select("pulled_at, changed_at, result").eq("id", 1).maybeSingle();
  if (error) throw error;
  return { pulledAt: data?.pulled_at ?? null, changedAt: data?.changed_at ?? null, result: (data?.result as unknown as PullResult | null) ?? null };
}
