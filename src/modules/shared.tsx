"use client";

// Pieces several pages share, so every view filters, labels and exports
// sessions the same way.

import { useMemo, useState } from "react";
import { bucketOf, tally, tallyBy, type Tally } from "@/lib/analytics";
import { shortDay } from "@/lib/dates";
import { PROGRAMME, blockOf, sectionOf, teachingWeek } from "@/lib/programme";
import { SPORTS, type Coach, type Session, type Sport } from "@/lib/types";
import { BUCKET_HEX, PAIR_HEX, type BarGroup, type Segment } from "@/components/charts";
import { SPORT_HEX } from "@/components/ui";
import { sessionClass, statusLabel, weekDates, type Cell } from "@/lib/report";

export { sessionClass, sessionRows, statusLabel, weekDates } from "@/lib/report";

export const ALL = "all";

export const STATUS_PILL_VALUE: Record<string, string> = {
  Completed: "Done",
  "Not done": "Not Done",
  "Not recorded": "Not reported",
  Upcoming: "Upcoming",
  Cancelled: "Cancelled",
  Postponed: "Postponed",
  Holiday: "Holiday",
};

// ---------------- Filters ----------------
export interface SessionFilter {
  week: string;
  date: string;
  cls: string;
  section: string;
  sport: string;
  coach: string;
  status: string;
  q: string;
}

export const EMPTY_FILTER: SessionFilter = { week: ALL, date: "", cls: ALL, section: ALL, sport: ALL, coach: ALL, status: ALL, q: "" };

export function useSessionFilter(initial: Partial<SessionFilter> = {}) {
  const [filter, setFilter] = useState<SessionFilter>({ ...EMPTY_FILTER, ...initial });
  const set = <K extends keyof SessionFilter>(key: K, value: SessionFilter[K]) =>
    setFilter((f) => ({ ...f, [key]: value, ...(key === "cls" ? { section: ALL } : {}) }));
  const reset = () => setFilter({ ...EMPTY_FILTER, ...initial });
  return { filter, set, reset };
}

export function applyFilter(sessions: Session[], f: SessionFilter, today: string, coachName: (id: string | null) => string) {
  const q = f.q.trim().toLowerCase();
  return sessions.filter(
    (s) =>
      (f.week === ALL || String(s.teachingWeek) === f.week) &&
      (!f.date || s.date === f.date) &&
      (f.cls === ALL || sessionClass(s) === f.cls) &&
      (f.section === ALL || sectionOf(s.groupLabel) === f.section) &&
      (f.sport === ALL || (s.sport ?? "none") === f.sport) &&
      (f.coach === ALL ||
        (f.coach === "none" ? !s.coachId && !s.assistantCoachId : s.coachId === f.coach || s.assistantCoachId === f.coach)) &&
      (f.status === ALL || statusLabel(s, today) === f.status) &&
      (!q ||
        [s.groupLabel, sessionClass(s), s.sport ?? "", s.activity ?? "", s.lesson ?? "", s.curriculumCode ?? "", coachName(s.coachId), coachName(s.assistantCoachId), s.additional ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(q))
  );
}

/** Choices for the filter selects, from the sessions that exist. */
export function useFilterOptions(sessions: Session[], coaches: Coach[], cls: string) {
  return useMemo(() => {
    const weeks = [...new Set(sessions.map((s) => s.teachingWeek))].sort((a, b) => a - b);
    const classes = [...new Set(sessions.map(sessionClass))].sort(byClass);
    const sections = [...new Set(sessions.filter((s) => cls === ALL || sessionClass(s) === cls).map((s) => sectionOf(s.groupLabel)))].sort(
      (a, b) => a.localeCompare(b, undefined, { numeric: true })
    );
    return {
      weeks: [{ value: ALL, label: "All weeks" }, ...weeks.map((w) => ({ value: String(w), label: `Week ${w} (${weekDates(w)})` }))],
      classes: [{ value: ALL, label: "All classes" }, ...classes.map((c) => ({ value: c, label: c }))],
      sections: [{ value: ALL, label: "All sections" }, ...sections.map((s) => ({ value: s, label: s }))],
      sports: [{ value: ALL, label: "All sports" }, ...SPORTS.map((s) => ({ value: s, label: s }))],
      coaches: [
        { value: ALL, label: "All coaches" },
        ...coaches.map((c) => ({ value: c.id, label: c.status === "Active" ? c.name : `${c.name} (inactive)` })),
        { value: "none", label: "No coach" },
      ],
      statuses: [ALL, "Completed", "Postponed", "Cancelled", "Not done", "Holiday", "Not recorded", "Upcoming"].map((v) => ({
        value: v,
        label: v === ALL ? "All statuses" : v,
      })),
    };
  }, [sessions, coaches, cls]);
}

/** Sessions in timetable order: date, then period (when known), then class. */
export const bySessionTime = (a: Session, b: Session) =>
  a.date.localeCompare(b.date) ||
  (a.period ?? 99) - (b.period ?? 99) ||
  (a.grade ?? 99) - (b.grade ?? 99) ||
  a.groupLabel.localeCompare(b.groupLabel, undefined, { numeric: true });

/** True when the coach leads or assists the session. */
export const takes = (s: Session, coachId: string | null) => !!coachId && (s.coachId === coachId || s.assistantCoachId === coachId);

export const byClass = (a: string, b: string) => {
  const n = (label: string) => Number(/^Class (\d+)/.exec(label)?.[1] ?? 99);
  return n(a) - n(b) || a.localeCompare(b);
};

/** The coaching team as it's shown side by side: active coaches in their team order, then the rest by name, inactive last. */
export const teamInOrder = (coaches: Coach[]) => {
  const order = (a: Coach, b: Coach) => (a.teamOrder ?? 99) - (b.teamOrder ?? 99) || a.name.localeCompare(b.name);
  return [...coaches.filter((c) => c.status === "Active").sort(order), ...coaches.filter((c) => c.status !== "Active").sort(order)];
};

// ---------------- Analytics shared by the overview pages ----------------
export function useProgrammeNumbers(sessions: Session[], today: string) {
  return useMemo(() => {
    const overall = tally(sessions, today);
    const weeks = [...tallyBy(sessions, today, (s) => String(s.teachingWeek))]
      .map(([w, t]) => ({ week: Number(w), tally: t }))
      .sort((a, b) => a.week - b.week);
    const classes = [...tallyBy(sessions, today, sessionClass)].map(([label, t]) => ({ label, tally: t })).sort((a, b) => byClass(a.label, b.label));
    const sports = SPORTS.map((sport) => ({ sport, tally: tally(sessions.filter((s) => s.sport === sport), today) }));
    return { overall, weeks, classes, sports };
  }, [sessions, today]);
}

/** Completed against scheduled (due) per teaching week, for the weekly trend. */
export const weeklyGroups = (weeks: { week: number; tally: Tally }[]): BarGroup[] =>
  weeks.map((w) => ({ label: `W${w.week}`, sub: weekDates(w.week), values: [w.tally.Done, w.tally.due] }));

export const weeklySeries = [
  { label: "Completed", color: PAIR_HEX.done },
  { label: "Scheduled so far", color: PAIR_HEX.planned },
];

export const sportSegments = (sports: { sport: Sport; tally: Tally }[], key: "Done" | "total" = "Done"): Segment[] =>
  sports.map((s) => ({ label: s.sport, value: s.tally[key], color: SPORT_HEX[s.sport] }));

export const statusSegments = (t: Tally): Segment[] => [
  { label: "Completed", value: t.Done, color: BUCKET_HEX.Done },
  { label: "Postponed", value: t.Postponed, color: BUCKET_HEX.Postponed },
  { label: "Missed", value: t.Missed, color: BUCKET_HEX.Missed },
  { label: "Not recorded", value: t["Not reported"], color: BUCKET_HEX["Not reported"] },
];

/** Where the programme is today, in words. */
export function programmeWhere(today: string) {
  const week = teachingWeek(today);
  if (today < PROGRAMME.startDate) return `Starts ${shortDay(PROGRAMME.startDate)}`;
  if (!week) return "All 24 weeks complete";
  return `Week ${week} of ${PROGRAMME.totalWeeks}, block ${blockOf(week)}`;
}

export { bucketOf };

// ---------------- Excel export ----------------

/** Downloads an .xlsx with one sheet per table; the first row of each is the header. */
export async function exportXlsx(fileName: string, sheets: { sheet: string; rows: Cell[][] }[]) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const toCells = (rows: Cell[][]) =>
    rows.map((row, i) => row.map((value) => (i === 0 ? { value: value ?? "", fontWeight: "bold" as const } : value)));
  const widths = (rows: Cell[][]) =>
    (rows[0] ?? []).map((_, c) => ({ width: Math.min(48, Math.max(8, ...rows.slice(0, 200).map((r) => String(r[c] ?? "").length + 2))) }));
  await writeExcelFile(
    sheets.map((s) => ({ data: toCells(s.rows), sheet: s.sheet.slice(0, 31), columns: widths(s.rows), stickyRowsCount: 1 }))
  ).toFile(fileName);
}

