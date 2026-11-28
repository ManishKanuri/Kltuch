"use client";

// Coach Attendance (deck page 14), admin only: mark each coach Present, Late
// or Absent per day, with the month's totals. Attendance stays inside KLUTCH.

import { useMemo, useState } from "react";
import { useStore, type AttendanceMark } from "@/lib/store";
import { WEEKDAYS, addDays, monthLabel, mondayOf, rangeLabel, shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import type { AttendanceStatus } from "@/lib/types";
import { Icon } from "@/components/icons";
import {
  Avatar,
  Card,
  FilterBar,
  FilterSelect,
  IconButton,
  Meter,
  Note,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatTile,
  Table,
  Td,
  Th,
  THead,
  TileRow,
  Tr,
} from "@/components/ui";
import { ALL, exportXlsx } from "./shared";

// Each tap moves to the next mark: not marked → present → late → absent → not marked.
const NEXT: Record<string, AttendanceMark> = { none: "Present", Present: "Late", Late: "Absent", Absent: null };

const MARK_STYLE: Record<AttendanceStatus, { cell: string; icon: "check" | "clock" | "x"; color: string }> = {
  Present: { cell: "bg-[#E3F5E6]", icon: "check", color: "text-[#2E9B3B]" },
  Late: { cell: "bg-[#FFF0DC]", icon: "clock", color: "text-[#E07B00]" },
  Absent: { cell: "bg-[#FDE8E8]", icon: "x", color: "text-[#E02424]" },
};

export default function CoachAttendance() {
  const { coaches, attendance, sessions, setAttendance, toast } = useStore();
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

  const monthMarks = attendance.filter((a) => a.date.startsWith(month) && active.some((c) => c.id === a.coachId));
  const count = (st: AttendanceStatus) => monthMarks.filter((m) => m.status === st).length;
  const share = (n: number) => (monthMarks.length ? `(${((n / monthMarks.length) * 100).toFixed(1)}%)` : undefined);

  async function cycle(coachId: string, date: string) {
    if (date > today) return;
    const current = markOf(coachId, date)?.status ?? "none";
    await setAttendance(coachId, date, NEXT[current]);
  }

  async function everyonePresent() {
    const unmarked = active.filter((c) => !markOf(c.id, today));
    for (const c of unmarked) await setAttendance(c.id, today, "Present");
    toast(unmarked.length ? `${unmarked.length} coach${unmarked.length === 1 ? "" : "es"} marked present for today` : "Everyone already has a mark for today");
  }

  function exportMonth() {
    const dates = [...new Set(attendance.filter((a) => a.date.startsWith(month)).map((a) => a.date))].sort();
    exportXlsx(`KLUTCH coach attendance ${month}.xlsx`, [
      {
        sheet: monthLabel(month),
        rows: [
          ["Coach", ...dates.map(shortDay), "Present", "Late", "Absent"],
          ...active.map((c) => {
            const mine = attendance.filter((a) => a.coachId === c.id && a.date.startsWith(month));
            return [
              c.name,
              ...dates.map((d) => mine.find((m) => m.date === d)?.status ?? ""),
              mine.filter((m) => m.status === "Present").length,
              mine.filter((m) => m.status === "Late").length,
              mine.filter((m) => m.status === "Absent").length,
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
        sub="Track and manage daily coach attendance. Only KLUTCH admins see this page."
        school
      />

      <FilterBar
        actions={
          <>
            <SecondaryButton icon="download" onClick={exportMonth}>
              Export (Excel)
            </SecondaryButton>
            <PrimaryButton icon="check" onClick={everyonePresent}>
              Everyone present today
            </PrimaryButton>
          </>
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
        <StatTile label="Present (days)" value={count("Present")} extra={share(count("Present"))} icon="check-circle" tone="green" sub={monthLabel(month)} />
        <StatTile label="Late" value={count("Late")} extra={share(count("Late"))} icon="clock" tone="orange" sub={monthLabel(month)} />
        <StatTile label="Absent" value={count("Absent")} extra={share(count("Absent"))} icon="cancel" tone="red" sub={monthLabel(month)} />
      </TileRow>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div>
            <h2 className="text-[1.375rem] font-extrabold text-content">Week of {rangeLabel(days[0], days[5])}</h2>
            <p className="text-[13.5px] text-muted">Tap a day to mark it: present, then late, then absent, then clear. Days ahead can&rsquo;t be marked.</p>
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
              <Th align="center">Present</Th>
              <Th align="center">Late</Th>
              <Th align="center">Absent</Th>
              <Th>Attendance</Th>
            </THead>
            <tbody>
              {active.map((c, i) => {
                const week = days.map((d) => markOf(c.id, d)?.status ?? null);
                const present = week.filter((m) => m === "Present").length;
                const late = week.filter((m) => m === "Late").length;
                const absent = week.filter((m) => m === "Absent").length;
                const marked = present + late + absent;
                const rate = marked ? (present / marked) * 100 : null;
                return (
                  <Tr key={c.id}>
                    <Td className="text-muted">{i + 1}</Td>
                    <Td>
                      <span className="flex items-center gap-3">
                        <Avatar name={c.name} size={36} index={i} />
                        <span>
                          <span className="block text-[15.5px] font-extrabold">{c.name}</span>
                          <span className="text-[12.5px] text-muted">{c.sport ?? "No sport set"}</span>
                        </span>
                      </span>
                    </Td>
                    {days.map((d) => {
                      const mark = markOf(c.id, d)?.status;
                      const future = d > today;
                      const hasSessions = sessions.some((s) => s.coachId === c.id && s.date === d);
                      const style = mark ? MARK_STYLE[mark] : null;
                      return (
                        <Td key={d} align="center" className="px-1.5">
                          <button
                            onClick={() => cycle(c.id, d)}
                            disabled={future}
                            aria-label={`${c.name}, ${shortDay(d)}: ${mark ?? "not marked"}${future ? "" : ". Tap to change."}`}
                            title={hasSessions ? "Has sessions this day" : "No sessions this day"}
                            className={`mx-auto flex h-11 w-full min-w-[3.5rem] items-center justify-center rounded-xl transition-colors ${
                              style ? style.cell : future ? "bg-elevated/50" : "border border-dashed border-line hover:border-klutch-blue"
                            } disabled:cursor-not-allowed`}
                          >
                            {style ? (
                              <Icon name={style.icon} size={22} strokeWidth={2.6} className={style.color} />
                            ) : (
                              !future && hasSessions && <span className="h-1.5 w-1.5 rounded-full bg-faint" />
                            )}
                          </button>
                        </Td>
                      );
                    })}
                    <Td align="center" className="text-[16px] font-bold">
                      {present}
                    </Td>
                    <Td align="center" className="text-[16px] font-bold">
                      {late}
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
                          <Meter value={rate} color="bg-[#4CBB17]" label={`${rate.toFixed(1)}% present this week`} />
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
          {(Object.keys(MARK_STYLE) as AttendanceStatus[]).map((st) => (
            <span key={st} className="flex items-center gap-1.5">
              <Icon name={MARK_STYLE[st].icon} size={18} strokeWidth={2.6} className={MARK_STYLE[st].color} /> {st}
            </span>
          ))}
          <span className="flex items-center gap-1.5 text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-faint" /> Has sessions, not marked
          </span>
        </div>
      </Card>
      <Note>The attendance figure counts on-time days only; late days show separately.</Note>
    </div>
  );
}
