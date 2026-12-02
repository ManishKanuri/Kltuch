// Attendance marked in the dashboard, written straight into the session
// sheet's Coach Attendance tab (2 Dec 2026).
//
// The browser saves the mark, then asks /api/sheet-push to send it. This reads
// the mark back from the database (never trusting the browser's copy) and
// posts that one cell to the sheet's script (integrations/google-sheets), which
// writes it and says which cell changed. One cell at a time, so a mark someone
// is typing in the sheet is never overwritten by a whole-tab copy. The
// minute-by-minute read (src/lib/sheet-pull.ts) then finds the sheet agreeing.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import type { AttendanceStatus } from "./types";

type Db = SupabaseClient<Database>;

/** What the sheet's Coach Attendance tab writes for each status (the pull reads them back). */
export const SHEET_MARK: Record<AttendanceStatus, string> = {
  Present: "P",
  Late: "LT",
  "Half Day": "HD",
  Leave: "L",
  Absent: "A",
  Holiday: "H",
};

export type PushResult =
  | { ok: true; cell: string; mark: string; coach: string; date: string }
  | { ok: false; reason: "not-connected" | "refused" | "not-found" | "failed"; message: string };

export type PushTarget = { url: string; secret: string };

const SCRIPT_TIMEOUT_MS = 25_000;

/** The sheet script's web app, if scripts/connect-sheet.ts has connected it. */
export async function pushTarget(db: Db): Promise<PushTarget | null> {
  const { data, error } = await db.rpc("sheet_sync_target");
  if (error) throw error;
  return data?.[0] ?? null;
}

/**
 * Sends the coach's saved mark for the date to the sheet. The target is the
 * connected script unless one is passed (the tests pass a stand-in).
 */
export async function pushAttendanceMark(db: Db, coachId: string, date: string, target?: PushTarget | null): Promise<PushResult> {
  const [{ data: coach, error: coachError }, { data: mark, error: markError }] = await Promise.all([
    db.from("coaches").select("name, full_name").eq("id", coachId).maybeSingle(),
    db.from("coach_attendance").select("status").eq("coach_id", coachId).eq("date", date).maybeSingle(),
  ]);
  if (coachError || markError) throw coachError ?? markError;
  if (!coach) return { ok: false, reason: "not-found", message: "That coach isn't in the dashboard." };

  const to = target === undefined ? await pushTarget(db) : target;
  if (!to) {
    return {
      ok: false,
      reason: "not-connected",
      message: "Saved in the dashboard. The sheet isn't connected yet, so it doesn't show there until the sheet's script is set up.",
    };
  }

  const code = mark ? SHEET_MARK[mark.status as AttendanceStatus] : "";
  let reply: { ok?: boolean; cell?: string; skipped?: boolean; error?: string } | null = null;
  try {
    const response = await fetch(to.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // The script answers from a redirect, which fetch follows.
      body: JSON.stringify({ secret: to.secret, mark: { coachNames: [coach.name, coach.full_name].filter(Boolean), date, code, at: Date.now() } }),
      signal: AbortSignal.timeout(SCRIPT_TIMEOUT_MS),
      cache: "no-store",
    });
    const text = await response.text();
    if (text.trim() === "refused") return { ok: false, reason: "refused", message: "The sheet's script refused the dashboard. Run scripts/connect-sheet.ts again." };
    try {
      reply = JSON.parse(text);
    } catch {
      // An older script answers "ok" to every ping without writing the mark.
      reply = null;
    }
    if (!response.ok || !reply) {
      return { ok: false, reason: "failed", message: "Saved in the dashboard, but the sheet's script didn't write it. Update the script to the latest KlutchSync.gs." };
    }
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return {
      ok: false,
      reason: "failed",
      message: timedOut ? "Saved in the dashboard, but the sheet took too long to answer. It shows there after the next change." : "Saved in the dashboard, but the sheet couldn't be reached.",
    };
  }

  if (!reply.ok) return { ok: false, reason: "not-found", message: `Saved in the dashboard, but not in the sheet: ${reply.error ?? "the script didn't say why."}` };
  // Skipped: a newer mark for that cell already reached the sheet.
  return { ok: true, cell: reply.skipped ? "" : (reply.cell ?? ""), mark: code, coach: coach.name, date };
}
