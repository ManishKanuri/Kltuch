"use client";

// Coach Attendance (deck page 14), admin only: each coach's day as the
// session sheet's Coach Attendance tab marks it (P, HD, L, A, H), with the
// month's totals. The team marks attendance in the sheet; the dashboard reads
// it every minute (src/lib/sheet-pull.ts). Attendance stays inside KLUTCH.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { WEEKDAYS, addDays, monthLabel, mondayOf, rangeLabel, shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { workedDay, workingDay, type AttendanceStatus } from "@/lib/types";
import { Icon } from "@/components/icons";
import { Avatar, Card, FilterBar, FilterSelect, IconButton, Meter, Note, PageHeader, SecondaryButton, StatTile, Table, Td, Th, THead, TileRow, Tr } from "@/components/ui";
import { ALL, exportXlsx, takes } from "./shared";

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

function Mark({ status, size = 22 }: { status: AttendanceStatus; size?: number }) {
  const style = MARK_STYLE[status];
  return style.icon ? (
    <Icon name={style.icon} size={size} strokeWidth={2.6} className={style.color} />
  ) : (
    <span className={`text-[15px] font-black ${style.color}`}>{style.letter}</span>
  );
}

export default function CoachAttendance() {
  const { coaches, attendance, sessions } = useStore();
  const today = todayISO();
  const months = useMemo(() => {
    const list: string[] = [];
    for (let m = PROGRAMME.startDate.slice(0, 7); m <= PROGRAMME.endDate.slice(0, 7); ) {
      list.push(m);
      const [y, mm] = m.split("-").map(Number);
      m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`;
    }
    return list;
  }, []);
  const [month, setMonth] = useState(months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0]);
  const [coachFilter, setCoachFilter] = useState(ALL);
  const [monday, setMonday] = useState(mondayOf(today < PROGRAMME.startDate ? PROGRAMME.startDate : today));
  const days = [0, 1, 2, 3, 4, 5].map((n) => addDays(monday, n));
  const active = coaches.filter((c) => c.status === "Active" && (coachFilter === ALL || c.id === coachFilter));
  const markOf = (coachId: string, date: string) => attendance.find((a) => a.coachId === coachId && a.date === date);

  // Working marks: holidays aside, up to today (the sheet marks holidays ahead).
  const monthMarks = attendance.filter((a) => a.date.startsWith(month) && a.date <= today && workingDay(a.status) && active.some((c) => c.id === a.coachId));
  const count = (st: AttendanceStatus) => monthMarks.filter((m) => m.status === st).length;
  const share = (n: number) => (monthMarks.length ? `(${((n / monthMarks.length) * 100).toFixed(1)}%)` : undefined);
  const worked = monthMarks.filter((m) => workedDay(m.status)).length;
  const halfDays = count("Half Day") + count("Late");
  // The legend lists what's in use; Late only if the dashboard has late marks from before.
  const legend = (Object.keys(MARK_STYLE) as AttendanceStatus[]).filter((st) => st !== "Late" || attendance.some((a) => a.status === "Late"));

  function exportMonth() {
    const dates = [...new Set(attendance.filter((a) => a.date.startsWith(month)).map((a) => a.date))].sort();
    exportXlsx(`KLUTCH coach attendance ${month}.xlsx`, [
      {
        sheet: monthLabel(month),
        rows: [
          ["Coach", ...dates.map(shortDay), "Present", "Late", "Half day", "Leave", "Absent", "Holiday"],
          ...active.map((c) => {
            const mine = attendance.filter((a) => a.coachId === c.id && a.date.startsWith(month));
            return [
              c.name,
              ...dates.map((d) => mine.find((m) => m.date === d)?.status ?? ""),
              ...(["Present", "Late", "Half Day", "Leave", "Absent", "Holiday"] as const).map((st) => mine.filter((m) => m.status === st).length),
            ];
          }),
        ],
      },
    ]);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="calendar"
        title="Coach Attendance"
        sub="Daily coach attendance from the session sheet. Only KLUTCH admins see this page."
        school
      />

      <FilterBar
        actions={
          <SecondaryButton icon="download" onClick={exportMonth}>
            Export (Excel)
          </SecondaryButton>
        }
      >
        <FilterSelect label="Month" value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: monthLabel(m) }))} />
        <FilterSelect
          label="Coach"
          value={coachFilter}
          onChange={setCoachFilter}
          options={[{ value: ALL, label: "All coaches" }, ...coaches.filter((c) => c.status === "Active").map((c) => ({ value: c.id, label: c.name }))]}
        />
      </FilterBar>

      <TileRow cols={4}>
        <StatTile label="Total coaches" value={active.length} icon="users" tone="blue" />
        <StatTile
          label="Days worked"
          value={worked}
          extra={share(worked)}
          icon="check-circle"
          tone="green"
          sub={halfDays ? `${monthLabel(month)}, ${halfDays} half or late` : monthLabel(month)}
        />
        <StatTile label="On leave" value={count("Leave")} extra={share(count("Leave"))} icon="calendar-x" tone="orange" sub={monthLabel(month)} />
        <StatTile label="Absent" value={count("Absent")} extra={share(count("Absent"))} icon="cancel" tone="red" sub={monthLabel(month)} />
      </TileRow>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div>
            <h2 className="text-[1.375rem] font-extrabold text-content">Week of {rangeLabel(days[0], days[5])}</h2>
            <p className="text-[13.5px] text-muted">
              Marked in the session sheet&rsquo;s Coach Attendance tab (P, HD, L, A or H). A change there shows here within a minute.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <IconButton icon="chevron-left" label="Previous week" onClick={() => setMonday(addDays(monday, -7))} />
            <SecondaryButton onClick={() => setMonday(mondayOf(today))}>This week</SecondaryButton>
            <IconButton icon="chevron-right" label="Next week" onClick={() => setMonday(addDays(monday, 7))} />
          </div>
        </div>
        <div className="px-5">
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
              {active.map((c, i) => {
                const week = days.filter((d) => d <= today).map((d) => markOf(c.id, d)?.status ?? null);
                const marked = week.filter((m): m is AttendanceStatus => !!m && workingDay(m)).length;
                const present = week.filter((m) => m && workedDay(m)).length;
                const leave = week.filter((m) => m === "Leave").length;
                const absent = week.filter((m) => m === "Absent").length;
                const rate = marked ? (present / marked) * 100 : null;
                return (
                  <Tr key={c.id}>
                    <Td className="text-muted">{i + 1}</Td>
                    <Td>
                      <span className="flex items-center gap-3">
                        <Avatar name={c.name} size={36} index={i} photo={c.photoUrl} />
                        <span>
                          <span className="block text-[15.5px] font-extrabold">{c.name}</span>
                          <span className="text-[12.5px] text-muted">{c.sport ?? "No sport set"}</span>
                        </span>
                      </span>
                    </Td>
                    {days.map((d) => {
                      const mark = markOf(c.id, d)?.status;
                      const future = d > today;
                      const hasSessions = sessions.some((s) => takes(s, c.id) && s.date === d && s.status !== "Holiday");
                      const style = mark ? MARK_STYLE[mark] : null;
                      return (
                        <Td key={d} align="center" className="px-1.5">
                          <span
                            role="img"
                            aria-label={`${c.name}, ${shortDay(d)}: ${mark ? LABEL[mark] : "not marked"}`}
                            title={`${mark ? LABEL[mark] : "Not marked"}${hasSessions ? ", has sessions" : ""}`}
                            className={`mx-auto flex h-11 w-full min-w-[3.5rem] items-center justify-center rounded-xl ${
                              style ? style.cell : future ? "bg-elevated/50" : "border border-dashed border-line"
                            }`}
                          >
                            {mark ? <Mark status={mark} /> : !future && hasSessions && <span className="h-1.5 w-1.5 rounded-full bg-faint" />}
                          </span>
                        </Td>
                      );
                    })}
                    <Td align="center" className="text-[16px] font-bold">
                      {present}
                    </Td>
                    <Td align="center" className="text-[16px] font-bold">
                      {leave}
                    </Td>
                    <Td align="center" className="text-[16px] font-bold">
                      {absent}
                    </Td>
                    <Td className="min-w-[9rem]">
                      {rate === null ? (
                        <span className="text-muted">Not marked</span>
                      ) : (
                        <>
                          <span className="text-[15px] font-extrabold">{rate.toFixed(1)}%</span>
                          <Meter value={rate} color="bg-[#4CBB17]" label={`${rate.toFixed(1)}% of marked days worked this week`} />
                        </>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </div>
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
      </Card>
      <Note>Attendance is the days worked (present or half day) out of the days marked, leaving out holidays.</Note>
    </div>
  );
}
