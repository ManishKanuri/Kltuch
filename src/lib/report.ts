// Session figures and spreadsheet rows shared by the dashboard (Excel
// exports) and the server (the Google Sheet feed). No React here.

import { addDays, rangeLabel } from "./dates";
import { classLabel, sectionOf, weekStart } from "./programme";
import type { Session } from "./types";

export type Cell = string | number | null;

/** "2–7 Nov" for a teaching week (Monday to Saturday). */
export const weekDates = (week: number) => rangeLabel(weekStart(week), addDays(weekStart(week), 5));

export const sessionClass = (s: Pick<Session, "grade" | "groupLabel">) => classLabel(s.grade, s.groupLabel);

// What a session's status reads as on screen. Admins record sessions, so an
// unrecorded past session is "Not recorded" and a future one "Upcoming".
export function statusLabel(s: Session, today: string): string {
  switch (s.status) {
    case "Done":
      return "Completed";
    case "Not Done":
      return "Not done";
    case "Not reported":
      return s.date < today ? "Not recorded" : "Upcoming";
    default:
      return s.status;
  }
}

/** The session register as spreadsheet rows. Remarks are included only for admins. */
export function sessionRows(list: Session[], today: string, coachName: (id: string | null) => string, withRemarks: boolean): Cell[][] {
  return [
    [
      "Session code",
      "Date",
      "Week",
      "Block",
      "Period",
      "Time",
      "Class",
      "Section",
      "Sport",
      "Curriculum",
      "Lesson",
      "Coach",
      "Status",
      "Reason",
      "Students",
      ...(withRemarks ? ["Remarks"] : []),
    ],
    ...list.map((s) => [
      s.code,
      s.date,
      s.teachingWeek,
      s.block,
      `P${s.period}`,
      `${s.startTime}–${s.endTime}`,
      sessionClass(s),
      sectionOf(s.groupLabel),
      s.sport,
      s.curriculumCode,
      s.lesson,
      s.coachId ? coachName(s.coachId) : "",
      statusLabel(s, today),
      s.reason,
      s.studentsPresent,
      ...(withRemarks ? [s.remarks] : []),
    ]),
  ];
}
