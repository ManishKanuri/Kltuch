"use client";

// Coach Attendance (deck page 14), for admins and the school: each coach's day
// as the session sheet's Coach Attendance tab marks it (P, HD, L, A, H), a week
// at a time or a month at a time with each week's days worked. The dashboard
// reads the tab every minute (src/lib/sheet-pull.ts). Admins can also mark a
// day here: it's saved, then written straight into that cell of the sheet
// (src/lib/sheet-push.ts). The school only views.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { WEEKDAYS, addDays, monthLabel, mondayOf, rangeLabel, shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { SHEET_MARK, type PushResult } from "@/lib/sheet-push";
import { workedDay, workingDay, type AttendanceStatus, type Coach } from "@/lib/types";
import { Icon } from "@/components/icons";
import { Avatar, Card, FilterBar, FilterSelect, IconButton, Meter, Note, PageHeader, SecondaryButton, StatTile, Table, Td, Th, THead, TileRow, Tr } from "@/components/ui";
import { ALL, exportXlsx, takes, teamInOrder } from "./shared";

type MarkStyle = { cell: string; color: string; letter: string; icon?: "check" | "clock" | "x" | "calendar-x" | "sun" };
const MARK_STYLE: Record<AttendanceStatus, MarkStyle> = {
  Present: { cell: "bg-[#E3F5E6]", icon: "check", color: "text-[#2E9B3B]", letter: "P" },
  Late: { cell: "bg-[#FFF0DC]", icon: "clock", color: "text-[#E07B00]", letter: "Late" },
  "Half Day": { cell: "bg-[#FFF4D6]", color: "text-[#8A5A00]", letter: "HD" },
  Leave: { cell: "bg-[#E8EEFB]", icon: "calendar-x", color: "text-[#3D5A99]", letter: "L" },
  Absent: { cell: "bg-[#FDE8E8]", icon: "x", color: "text-[#E02424]", letter: "A" },
  Holiday: { cell: "bg-[#F1EBFE]", icon: "sun", color: "text-[#6D3FD8]", letter: "H" },
};
const LABEL: Record<AttendanceStatus, string> = { Present: "Present", Late: "Late", "Half Day": "Half day", Leave: "Leave", Absent: "Absent", Holiday: "Holiday" };
const STATUSES = ["Present", "Late", "Half Day", "Leave", "Absent", "Holiday"] as const;
// What an admin can mark: the sheet's own marks (Late only shows on old marks).
const MARKABLE: AttendanceStatus[] = ["Present", "Half Day", "Leave", "Absent", "Holiday"];

type View = "week" | "month";

function Mark({ status, size = 22 }: { status: AttendanceStatus; size?: number }) {
  const style = MARK_STYLE[status];
  return style.icon ? (
    <Icon name={style.icon} size={size} strokeWidth={2.6} className={style.color} />
  ) : (
    <span className={`text-[15px] font-black ${style.color}`}>{style.letter}</span>
  );
}

export default function CoachAttendance() {
  const { role, coaches, attendance, sessions, setAttendance, toast } = useStore();
  const canMark = role === "admin";
  const [sending, setSending] = useState<Set<string>>(new Set());
  const today = todayISO();

  /** Saves the mark, then writes it into the sheet and says where. */
  async function mark(coach: Coach, date: string, status: AttendanceStatus | null) {
    const key = `${coach.id}|${date}`;
    setSending((s) => new Set(s).add(key));
    try {
      if (!(await setAttendance(coach.id, date, status))) return; // the store's toast says why
      const response = await fetch("/api/sheet-push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coachId: coach.id, date }),
      });
      const result = (await response.json()) as PushResult;
      const what = `${coach.name}, ${shortDay(date)}: ${status ? LABEL[status] : "not marked"}`;
      toast(result.ok ? `${what}. Updated in the sheet${result.cell ? ` (Coach Attendance, cell ${result.cell})` : ""}.` : `${what}. ${result.message}`);
    } catch {
      toast("Saved in the dashboard, but it couldn't be sent to the sheet.");
    } finally {
      setSending((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
    }
  }
  const months = useMemo(() => {
    const list: string[] = [];
    for (let m = PROGRAMME.startDate.slice(0, 7); m <= PROGRAMME.endDate.slice(0, 7); ) {
      list.push(m);
      const [y, mm] = m.split("-").map(Number);
      m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`;
    }
    return list;
  }, []);
  const [view, setView] = useState<View>("week");
  const [month, setMonth] = useState(months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0]);
  const [coachFilter, setCoachFilter] = useState(ALL);
  const [monday, setMonday] = useState(mondayOf(today < PROGRAMME.startDate ? PROGRAMME.startDate : today));
  const days = [0, 1, 2, 3, 4, 5].map((n) => addDays(monday, n));
  const team = teamInOrder(coaches.filter((c) => c.status === "Active"));
  const shown = team.filter((c) => coachFilter === ALL || c.id === coachFilter);
  const markOf = (coachId: string, date: string) => attendance.find((a) => a.coachId === coachId && a.date === date);

  // The month's teaching weeks, Monday to Saturday, cut to the month.
  const monthWeeks = useMemo(() => {
    const list: string[][] = [];
    for (let m = mondayOf(`${month}-01`); m.slice(0, 7) <= month; m = addDays(m, 7)) {
      const dates = [0, 1, 2, 3, 4, 5].map((n) => addDays(m, n)).filter((d) => d.startsWith(month));
      if (dates.length) list.push(dates);
    }
    return list;
  }, [month]);

  // The tiles cover what's on screen: the week shown, or the month.
  const inPeriod = (date: string) => (view === "week" ? date >= days[0] && date <= days[5] : date.startsWith(month));
  const periodLabel = view === "week" ? rangeLabel(days[0], days[5]) : monthLabel(month);
  // Working marks: holidays aside, up to today (the sheet marks holidays ahead).
  const marks = attendance.filter((a) => inPeriod(a.date) && a.date <= today && workingDay(a.status) && shown.some((c) => c.id === a.coachId));
  const count = (st: AttendanceStatus) => marks.filter((m) => m.status === st).length;
  const share = (n: number) => (marks.length ? `(${((n / marks.length) * 100).toFixed(1)}%)` : undefined);
  const worked = marks.filter((m) => workedDay(m.status)).length;
  const halfDays = count("Half Day") + count("Late");
  // The legend lists what's in use; Late only if the dashboard has late marks from before.
  const legend = (Object.keys(MARK_STYLE) as AttendanceStatus[]).filter((st) => st !== "Late" || attendance.some((a) => a.status === "Late"));

  function exportPeriod() {
    const dates = view === "week" ? days : [...new Set(attendance.filter((a) => a.date.startsWith(month)).map((a) => a.date))].sort();
    exportXlsx(`KLUTCH coach attendance ${view === "week" ? `week of ${days[0]}` : month}.xlsx`, [
      {
        sheet: view === "week" ? `Week of ${days[0]}` : monthLabel(month),
        rows: [
          ["Coach", ...dates.map(shortDay), "Present", "Late", "Half day", "Leave", "Absent", "Holiday"],
          ...shown.map((c) => {
            const mine = attendance.filter((a) => a.coachId === c.id && inPeriod(a.date));
            return [c.name, ...dates.map((d) => mine.find((m) => m.date === d)?.status ?? ""), ...STATUSES.map((st) => mine.filter((m) => m.status === st).length)];
          }),
        ],
      },
    ]);
  }

  return (
    <div className="space-y-6">
      <PageHeader icon="calendar" title="Coach Attendance" sub="Each coach's attendance from the session sheet, by week or by month." school />

      <FilterBar
        actions={
          <SecondaryButton icon="download" onClick={exportPeriod}>
            Export (Excel)
          </SecondaryButton>
        }
      >
        <FilterSelect
          label="View"
          value={view}
          onChange={(v) => setView(v as View)}
          options={[
            { value: "week", label: "Weekly" },
            { value: "month", label: "Monthly" },
          ]}
        />
        {view === "month" && <FilterSelect label="Month" value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} />}
        <FilterSelect label="Coach" value={coachFilter} onChange={setCoachFilter} options={[{ value: ALL, label: "All coaches" }, ...team.map((c) => ({ value: c.id, label: c.name }))]} />
      </FilterBar>

      <TileRow cols={4}>
        <StatTile label="Total coaches" value={shown.length} icon="users" tone="blue" />
        <StatTile
          label="Days worked"
          value={worked}
          extra={share(worked)}
          icon="check-circle"
          tone="green"
          sub={halfDays ? `${periodLabel}, ${halfDays} half or late` : periodLabel}
        />
        <StatTile label="On leave" value={count("Leave")} extra={share(count("Leave"))} icon="calendar-x" tone="orange" sub={periodLabel} />
        <StatTile label="Absent" value={count("Absent")} extra={share(count("Absent"))} icon="cancel" tone="red" sub={periodLabel} />
      </TileRow>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div>
            <h2 className="text-[1.375rem] font-extrabold text-content">{view === "week" ? `Week of ${periodLabel}` : periodLabel}</h2>
            <p className="text-[13.5px] text-muted">
              {view === "month"
                ? "Days worked out of the days marked, week by week. Holidays are left out."
                : canMark
                  ? "Pick a day to mark it: it goes straight into the session sheet’s Coach Attendance tab. A mark made in the sheet shows here within a minute."
                  : "Marked in the session sheet’s Coach Attendance tab (P, HD, L, A or H). A change there shows here within a minute."}
            </p>
          </div>
          {view === "week" ? (
            <div className="flex items-center gap-2">
              <IconButton icon="chevron-left" label="Previous week" onClick={() => setMonday(addDays(monday, -7))} />
              <SecondaryButton onClick={() => setMonday(mondayOf(today))}>This week</SecondaryButton>
              <IconButton icon="chevron-right" label="Next week" onClick={() => setMonday(addDays(monday, 7))} />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <IconButton icon="chevron-left" label="Previous month" onClick={() => setMonth(months[Math.max(0, months.indexOf(month) - 1)])} />
              <SecondaryButton onClick={() => setMonth(months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0])}>This month</SecondaryButton>
              <IconButton icon="chevron-right" label="Next month" onClick={() => setMonth(months[Math.min(months.length - 1, months.indexOf(month) + 1)])} />
            </div>
          )}
        </div>
        <div className="px-5">
          {view === "week" ? (
            <WeekGrid
              coaches={shown}
              days={days}
              today={today}
              markOf={markOf}
              hasSessions={(id, d) => sessions.some((s) => takes(s, id) && s.date === d && s.status !== "Holiday")}
              onMark={canMark ? mark : undefined}
              sending={sending}
            />
          ) : (
            <MonthTable coaches={shown} weeks={monthWeeks} today={today} markOf={markOf} />
          )}
        </div>
        {view === "week" ? (
          <div className="flex flex-wrap items-center gap-4 px-5 py-4 text-[14.5px] font-semibold text-content">
            {legend.map((st) => (
              <span key={st} className="flex items-center gap-1.5">
                <span className={`flex h-7 min-w-7 items-center justify-center rounded-lg px-1 ${MARK_STYLE[st].cell}`}>
                  <Mark status={st} size={16} />
                </span>
                {LABEL[st]}
              </span>
            ))}
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-faint" /> Has sessions, not marked
            </span>
          </div>
        ) : (
          <div className="h-5" />
        )}
      </Card>
      <Note>Attendance is the days worked (present or half day) out of the days marked, leaving out holidays.</Note>
    </div>
  );
}

type MarkOf = (coachId: string, date: string) => { status: AttendanceStatus } | undefined;

/** A coach's working marks over some dates, up to today. */
function tallyDays(coachId: string, dates: string[], today: string, markOf: MarkOf) {
  const due = dates.filter((d) => d <= today);
  const all = due.map((d) => markOf(coachId, d)?.status).filter((m): m is AttendanceStatus => !!m);
  const working = all.filter(workingDay);
  return {
    due: due.length,
    marked: working.length,
    worked: working.filter(workedDay).length,
    leave: working.filter((m) => m === "Leave").length,
    absent: working.filter((m) => m === "Absent").length,
    holidays: all.length - working.length,
  };
}

function CoachCell({ coach: c, index }: { coach: Coach; index: number }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar name={c.name} size={36} index={index} photo={c.photoUrl} />
      <span>
        <span className="block text-[15.5px] font-extrabold">{c.name}</span>
        <span className="text-[12.5px] text-muted">{c.sport ?? "No sport set"}</span>
      </span>
    </span>
  );
}

function RateCell({ worked, marked, period }: { worked: number; marked: number; period: string }) {
  if (!marked) return <span className="text-muted">Not marked</span>;
  const rate = (worked / marked) * 100;
  return (
    <>
      <span className="text-[15px] font-extrabold">{rate.toFixed(1)}%</span>
      <Meter value={rate} color="bg-[#4CBB17]" label={`${rate.toFixed(1)}% of marked days worked ${period}`} />
    </>
  );
}

function WeekGrid({
  coaches,
  days,
  today,
  markOf,
  hasSessions,
  onMark,
  sending,
}: {
  coaches: Coach[];
  days: string[];
  today: string;
  markOf: MarkOf;
  hasSessions: (coachId: string, date: string) => boolean;
  onMark?: (coach: Coach, date: string, status: AttendanceStatus | null) => void;
  sending: Set<string>;
}) {
  return (
    <Table>
      <THead>
        <Th>S. No.</Th>
        <Th>Coach</Th>
        {days.map((d, i) => (
          <Th key={d} align="center">
            {WEEKDAYS[i]}
            <span className="block text-[12.5px] font-medium text-white/80">{shortDay(d).split(" ").slice(1).join(" ")}</span>
          </Th>
        ))}
        <Th align="center">Worked</Th>
        <Th align="center">Leave</Th>
        <Th align="center">Absent</Th>
        <Th>Attendance</Th>
      </THead>
      <tbody>
        {coaches.map((c, i) => {
          const t = tallyDays(c.id, days, today, markOf);
          return (
            <Tr key={c.id}>
              <Td className="text-muted">{i + 1}</Td>
              <Td>
                <CoachCell coach={c} index={i} />
              </Td>
              {days.map((d) => {
                const mark = markOf(c.id, d)?.status;
                const future = d > today;
                const busy = hasSessions(c.id, d);
                const style = mark ? MARK_STYLE[mark] : null;
                const box = `mx-auto flex h-11 w-full min-w-[3.5rem] items-center justify-center rounded-xl ${
                  style ? style.cell : future ? "bg-elevated/50" : "border border-dashed border-line"
                }`;
                const inside = mark ? <Mark status={mark} /> : !future && busy && <span className="h-1.5 w-1.5 rounded-full bg-faint" />;
                const title = `${mark ? LABEL[mark] : "Not marked"}${busy ? ", has sessions" : ""}`;
                return (
                  <Td key={d} align="center" className="px-1.5">
                    {onMark ? (
                      // A native list over the cell: works by mouse, keyboard and touch.
                      <label
                        title={title}
                        className={`relative cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent hover:brightness-95 ${box} ${
                          sending.has(`${c.id}|${d}`) ? "animate-pulse" : ""
                        }`}
                      >
                        {inside}
                        <select
                          aria-label={`${c.name}, ${shortDay(d)}`}
                          value={mark ?? ""}
                          disabled={sending.has(`${c.id}|${d}`)}
                          onChange={(e) => onMark(c, d, (e.target.value || null) as AttendanceStatus | null)}
                          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                        >
                          <option value="">Not marked</option>
                          {(mark === "Late" ? [...MARKABLE, "Late" as const] : MARKABLE).map((st) => (
                            <option key={st} value={st}>
                              {LABEL[st]} ({SHEET_MARK[st]})
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <span role="img" aria-label={`${c.name}, ${shortDay(d)}: ${mark ? LABEL[mark] : "not marked"}`} title={title} className={box}>
                        {inside}
                      </span>
                    )}
                  </Td>
                );
              })}
              <Td align="center" className="text-[16px] font-bold">
                {t.worked}
              </Td>
              <Td align="center" className="text-[16px] font-bold">
                {t.leave}
              </Td>
              <Td align="center" className="text-[16px] font-bold">
                {t.absent}
              </Td>
              <Td className="min-w-[9rem]">
                <RateCell worked={t.worked} marked={t.marked} period="this week" />
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

function MonthTable({ coaches, weeks, today, markOf }: { coaches: Coach[]; weeks: string[][]; today: string; markOf: MarkOf }) {
  const month = monthLabel(weeks[0]?.[0] ?? today);
  return (
    <Table>
      <THead>
        <Th>Coach</Th>
        {weeks.map((dates) => (
          <Th key={dates[0]} align="center">
            Week
            <span className="block whitespace-nowrap text-[12.5px] font-medium text-white/80">{weekLabel(dates)}</span>
          </Th>
        ))}
        <Th align="center">Month</Th>
        <Th>Attendance</Th>
      </THead>
      <tbody>
        {coaches.map((c, i) => {
          const total = tallyDays(c.id, weeks.flat(), today, markOf);
          return (
            <Tr key={c.id}>
              <Td>
                <CoachCell coach={c} index={i} />
              </Td>
              {weeks.map((dates) => (
                <Td key={dates[0]} align="center" className="px-1.5">
                  <DaysCell coach={c} label={weekLabel(dates)} t={tallyDays(c.id, dates, today, markOf)} />
                </Td>
              ))}
              <Td align="center" className="bg-elevated/60 px-1.5">
                <DaysCell coach={c} label={month} t={total} />
              </Td>
              <Td className="min-w-[9rem]">
                <RateCell worked={total.worked} marked={total.marked} period={`in ${month}`} />
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** Days worked of the days marked, with any leave or absences under it. */
function DaysCell({ coach: c, label, t }: { coach: Coach; label: string; t: ReturnType<typeof tallyDays> }) {
  if (t.due === 0)
    return (
      <span className="text-muted" aria-label={`${label}: still to come`}>
        &ndash;
      </span>
    );
  if (t.marked === 0) return <span className="text-[13px] text-muted">{t.holidays ? "Holiday" : "Not marked"}</span>;
  return (
    <span className="block min-w-[4.5rem]" aria-label={`${c.name}, ${label}: worked ${t.worked} of ${t.marked} days`}>
      <span className="text-[15.5px] font-extrabold tabular-nums">
        {t.worked}
        <span className="font-semibold text-muted">/{t.marked}</span>
      </span>
      {(t.leave > 0 || t.absent > 0) && (
        <span className="block text-[12px] font-semibold">
          {t.leave > 0 && <span className={MARK_STYLE.Leave.color}>{t.leave} leave</span>}
          {t.leave > 0 && t.absent > 0 && ", "}
          {t.absent > 0 && <span className={MARK_STYLE.Absent.color}>{t.absent} absent</span>}
        </span>
      )}
    </span>
  );
}

/** "2–7 Nov", or "30 Nov" for a week the month cuts to one day. */
const weekLabel = (dates: string[]) => (dates.length > 1 ? rangeLabel(dates[0], dates[dates.length - 1]) : shortDay(dates[0]).split(" ").slice(1).join(" "));
