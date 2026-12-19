// The KLUTCH session sheet (Google Sheets) and the dashboard keep the same
// sessions, edited in either place. This file is the one translation between
// a session and a row of the sheet's "Session Management" tab:
//
//   DATE | CLASS | SECTION | SPORT TAUGHT | DRILLS/ACTIVITY | COACH 1 | COACH 2 | SESSION STATUS | REMARKS
//
// plus a hidden SESSION ID column the sync adds. A blank status means not
// recorded yet. REMARKS holds the reason for a cancelled, not-done or
// postponed session (what the school sees as "why") and the remarks for any
// other session.

import { gradeOf, sectionOf } from "./programme";
import { SPORTS, type Session, type SessionStatus, type Sport } from "./types";

export const SHEET_TAB = "Session Management";
export const SHEET_HEADERS = [
  "DATE",
  "CLASS",
  "SECTION",
  "SPORT TAUGHT",
  "DRILLS/ACTIVITY",
  "COACH 1",
  "COACH 2",
  "SESSION STATUS",
  "REMARKS",
] as const;

/** The statuses offered in the sheet; blank = not recorded. */
export const SHEET_STATUSES: Exclude<SessionStatus, "Not reported">[] = ["Done", "Not Done", "Cancelled", "Postponed", "Holiday"];

/** Statuses whose REMARKS are the reason the session didn't go ahead. */
const REASON_STATUSES = new Set<SessionStatus>(["Not Done", "Cancelled", "Postponed"]);
export const remarksAreReason = (status: SessionStatus) => REASON_STATUSES.has(status);

export interface SheetRow {
  id: string | null;
  date: string; // yyyy-mm-dd
  grade: number | null; // null for a mixed group such as 9C/8A
  section: string; // "G", or the whole group for a mixed one ("9C/8A")
  sport: string;
  activity: string;
  coach1: string;
  coach2: string;
  status: string; // "" = not recorded
  remarks: string;
}

const byClass = (a: Session, b: Session) =>
  a.date.localeCompare(b.date) ||
  (a.grade ?? 99) - (b.grade ?? 99) ||
  a.groupLabel.localeCompare(b.groupLabel, undefined, { numeric: true }) ||
  (a.period ?? 99) - (b.period ?? 99) ||
  a.code.localeCompare(b.code);

/** Sessions in the order the sheet lists them: date, then class and section. */
export const sheetOrder = (sessions: Session[]) => [...sessions].sort(byClass);

export function toSheetRow(s: Session, coachName: (id: string | null) => string): SheetRow {
  const grade = gradeOf(s.groupLabel);
  return {
    id: s.id,
    date: s.date,
    grade,
    section: sectionOf(s.groupLabel),
    sport: s.sport ?? "",
    activity: s.activity ?? "",
    coach1: s.coachId ? coachName(s.coachId) : "",
    coach2: s.assistantCoachId ? coachName(s.assistantCoachId) : "",
    status: s.status === "Not reported" ? "" : s.status,
    remarks: (remarksAreReason(s.status) ? s.reason : s.remarks) ?? "",
  };
}

// ---------- Reading what someone typed into the sheet ----------

const clean = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

/** "Basketball", "basketball " -> Basketball; anything else is not a dashboard sport. */
export function parseSport(text: string): Sport | null {
  const t = clean(text).toLowerCase().replace(/\s+/g, " ");
  if (t === "free play" || t === "free play (supervised)" || t === "supervised free-play") return "Supervised Free Play";
  return SPORTS.find((s) => s.toLowerCase() === t) ?? null;
}

/** "" -> Not reported; "done", "Not done", "HOLIDAY" … -> the status; anything else null. */
export function parseStatus(text: string): SessionStatus | null {
  const t = clean(text).toLowerCase().replace(/\s+/g, " ");
  if (!t) return "Not reported";
  return SHEET_STATUSES.find((s) => s.toLowerCase() === t) ?? null;
}

/**
 * The session group for a CLASS and SECTION: 8 + "G" -> 8G, 10 + "J/L" ->
 * 10J/10L, 10 + "S (3)" -> 10S (3), and a blank class with "9C/8A" -> the
 * mixed group 9C/8A.
 */
export function groupFrom(gradeText: string, sectionText: string): { groupLabel: string; grade: number | null } | null {
  const section = clean(sectionText).toUpperCase().replace(/\s+/g, "");
  const gradeNum = Number(clean(gradeText));
  // A section with a count after it, as the sheet writes 10 + "S (3)": the group 10S (3).
  const counted = /^([A-Z]{1,2})\((\d{1,2})\)$/.exec(section);
  if (counted) {
    if (!Number.isInteger(gradeNum) || gradeNum < 1 || gradeNum > 12) return null;
    return { groupLabel: `${gradeNum}${counted[1]} (${counted[2]})`, grade: gradeNum };
  }
  if (/\d/.test(section)) {
    // A whole group such as 9C/8A typed in SECTION.
    if (!/^\d{1,2}[A-Z]{1,2}(\/\d{1,2}[A-Z]{1,2})*$/.test(section)) return null;
    return { groupLabel: section, grade: gradeOf(section) };
  }
  if (!Number.isInteger(gradeNum) || gradeNum < 1 || gradeNum > 12) return null;
  if (!/^[A-Z]{1,2}(\/[A-Z]{1,2})*$/.test(section)) return null;
  const groupLabel = section
    .split("/")
    .map((part) => `${gradeNum}${part}`)
    .join("/");
  return { groupLabel, grade: gradeNum };
}

export const isIsoDate = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));
