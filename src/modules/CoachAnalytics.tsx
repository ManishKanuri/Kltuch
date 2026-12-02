"use client";

// Coach Analytics (deck pages 6 and 15), admin only: the whole team's
// workload, delivery and attendance, or one coach in detail.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deliveryRate, tally, tallyBy } from "@/lib/analytics";
import { monthLabel, shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { workedDay, workingDay, type AttendanceStatus, type Coach, type CoachAttendance, type Session } from "@/lib/types";
import { BUCKET_HEX, Donut, DonutKey, GroupedBars, HBars, PAIR_HEX } from "@/components/charts";
import { Icon } from "@/components/icons";
import {
  Avatar,
  Card,
  FilterBar,
  FilterSelect,
  HeroTile,
  PageHeader,
  Panel,
  SecondaryButton,
  SportLabel,
  StatTile,
  StatusPill,
  Table,
  Td,
  Th,
  THead,
  TileRow,
  Tr,
} from "@/components/ui";
import { RatePill } from "./Dashboard";
import { ALL, byClass, exportXlsx, sessionClass, statusSegments, takes, weekDates } from "./shared";

interface CoachNumbers {
  coach: Coach;
  sessions: Session[];
  assigned: number; // due so far
  completed: number;
  extra: number; // completed sessions added outside the timetable
  rate: number | null;
  workingDays: number; // days marked in the sheet's Coach Attendance, holidays aside
  daysWorked: number; // days marked present, late or half day
  attendance: number | null;
  marks: CoachAttendance[];
}

const coachLabel = (c: Coach) => (c.status === "Active" ? c.name : `${c.name} (inactive)`);

function numbersFor(coach: Coach, sessions: Session[], attendance: CoachAttendance[], today: string, inPeriod: (d: string) => boolean): CoachNumbers {
  const mine = sessions.filter((s) => takes(s, coach.id) && inPeriod(s.date));
  const t = tally(mine, today);
  const marks = attendance.filter((a) => a.coachId === coach.id && inPeriod(a.date) && a.date <= today);
  const workingDays = marks.filter((m) => workingDay(m.status)).length;
  const daysWorked = marks.filter((m) => workedDay(m.status)).length;
  return {
    coach,
    sessions: mine,
    assigned: t.due,
    completed: t.Done,
    extra: mine.filter((s) => !s.slotId && s.status === "Done").length,
    rate: deliveryRate(t),
    workingDays,
    daysWorked,
    attendance: workingDays ? Math.min(100, Math.round((daysWorked / workingDays) * 100)) : null,
    marks,
  };
}

export default function CoachAnalytics() {
  const { coaches, sessions, attendance } = useStore();
  const today = todayISO();
  const [coachId, setCoachId] = useState(ALL);
  const [month, setMonth] = useState(ALL);
  const months = useMemo(() => [...new Set(sessions.map((s) => s.date.slice(0, 7)))].sort(), [sessions]);
  // The active team, then any inactive coach who took sessions in the period
  // (shown lighter), so their work still counts.
  const team = useMemo(() => {
    const all = coaches.map((c) => numbersFor(c, sessions, attendance, today, (d) => month === ALL || d.startsWith(month)));
    return [...all.filter((n) => n.coach.status === "Active"), ...all.filter((n) => n.coach.status !== "Active" && n.sessions.length > 0)];
  }, [coaches, sessions, attendance, today, month]);
  const selected = coachId === ALL ? null : team.find((n) => n.coach.id === coachId) ?? null;

  function exportTeam() {
    exportXlsx(`KLUTCH coach analytics ${month === ALL ? "programme" : month}.xlsx`, [
      {
        sheet: "Coaches",
        rows: [
          ["Coach", "Sport", "Sessions due", "Completed", "Extra", "Delivery %", "Working days", "Days worked", "Attendance %"],
          ...team.map((n) => [n.coach.name, n.coach.sport, n.assigned, n.completed, n.extra, n.rate, n.workingDays, n.daysWorked, n.attendance]),
        ],
      },
    ]);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="analytics"
        title="Coach Analytics"
        sub="Individual coach performance, workload, session delivery and attendance."
        actions={
          <SecondaryButton icon="download" onClick={exportTeam}>
            Export (Excel)
          </SecondaryButton>
        }
      />

      <FilterBar>
        <FilterSelect
          label="Coach"
          value={coachId}
          onChange={setCoachId}
          options={[{ value: ALL, label: "All coaches" }, ...team.map((n) => ({ value: n.coach.id, label: coachLabel(n.coach) }))]}
          width="w-52"
        />
        <FilterSelect
          label="Month"
          value={month}
          onChange={setMonth}
          options={[{ value: ALL, label: "Whole programme" }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))]}
          width="w-52"
        />
      </FilterBar>

      {selected ? <OneCoach n={selected} today={today} /> : <Team team={team} />}
    </div>
  );
}

function Team({ team }: { team: CoachNumbers[] }) {
  const sum = (k: "assigned" | "completed" | "extra" | "workingDays" | "daysWorked") => team.reduce((n, c) => n + c[k], 0);
  const overall = sum("assigned") ? Math.round((sum("completed") / sum("assigned")) * 100) : null;
  const marks = team.flatMap((n) => n.marks);
  const attendanceRate = sum("workingDays") ? Math.min(100, Math.round((sum("daysWorked") / sum("workingDays")) * 100)) : null;

  return (
    <>
      <TileRow cols={6}>
        <HeroTile label="Active coaches" value={team.filter((n) => n.coach.status === "Active").length} icon="users" tone="blue" />
        <HeroTile label="Sessions due" value={sum("assigned")} icon="calendar" tone="green" />
        <HeroTile label="Completed sessions" value={sum("completed")} icon="check-circle" tone="blue" />
        <HeroTile label="Extra sessions" value={`+${sum("extra")}`} icon="trend-up" tone="orange" />
        <HeroTile label="Overall delivery" value={overall === null ? "—" : `${overall}%`} icon="refresh" tone="purple" />
        <HeroTile label="Days worked" value={`${sum("daysWorked")} / ${sum("workingDays")}`} icon="calendar" tone="blue" />
      </TileRow>

      <Card className="overflow-hidden">
        <div className="px-5 pb-3 pt-5">
          <h2 className="flex items-center gap-3 text-[1.25rem] font-extrabold text-content">
            Coach Performance &amp; Workload <span aria-hidden className="h-[3px] w-9 rounded-full bg-klutch-orange" />
          </h2>
          <p className="text-[13.5px] text-muted">Working days are the days marked in the sheet&rsquo;s Coach Attendance, holidays aside; days worked are present, late or half days.</p>
        </div>
        <Table className="rounded-none">
          <THead>
            <Th>Coach</Th>
            <Th>Sport</Th>
            <Th align="center">Sessions due</Th>
            <Th align="center">Completed</Th>
            <Th align="center">Extra</Th>
            <Th align="center">Delivery rate</Th>
            <Th align="center">Working days</Th>
            <Th align="center">Days worked</Th>
            <Th align="center">Attendance</Th>
          </THead>
          <tbody>
            {team.map((n, i) => (
              <Tr key={n.coach.id} faded={n.coach.status !== "Active"}>
                <Td>
                  <span className="flex items-center gap-3">
                    <Avatar name={n.coach.name} size={36} index={i} photo={n.coach.photoUrl} />
                    <span>
                      <span className="block text-[15.5px] font-extrabold">{n.coach.name}</span>
                      {n.coach.status !== "Active" && <span className="text-[12.5px] font-semibold text-muted">Inactive</span>}
                    </span>
                  </span>
                </Td>
                <Td>
                  <SportLabel sport={n.coach.sport} />
                </Td>
                <Td align="center">{n.assigned}</Td>
                <Td align="center" className="font-bold">
                  {n.completed}
                </Td>
                <Td align="center">{n.extra ? <StatusPill value="Done" label={`+${n.extra}`} /> : 0}</Td>
                <Td align="center">{n.rate === null ? <span className="text-muted">—</span> : <RatePill rate={n.rate} />}</Td>
                <Td align="center">{n.workingDays}</Td>
                <Td align="center">{n.daysWorked}</Td>
                <Td align="center">{n.attendance === null ? <span className="text-muted">—</span> : <RatePill rate={n.attendance} />}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Session Completion by Coach" sub="Completed out of due.">
          <HBars
            rows={team.map((n) => ({
              label: coachLabel(n.coach),
              value: n.rate ?? 0,
              display: n.rate === null ? "—" : `${n.rate}%`,
              color: n.coach.status === "Active" ? undefined : "#B7C3D6",
            }))}
            max={100}
          />
        </Panel>
        <Panel title="Due vs Completed Sessions">
          <GroupedBars
            groups={team.map((n) => ({ label: n.coach.name, sub: n.coach.status === "Active" ? undefined : "Inactive", values: [n.assigned, n.completed] }))}
            series={[
              { label: "Due", color: PAIR_HEX.done },
              { label: "Completed", color: PAIR_HEX.planned },
            ]}
            height={170}
            tableHeading="Coach"
          />
        </Panel>
        <Panel title="Coach Attendance">
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
            <Donut
              size={156}
              segments={attendanceSegments(marks)}
              label="Attendance marks: present, half day, leave and absent"
              center={
                <>
                  <span className="text-[1.75rem] font-black leading-none tabular-nums">{attendanceRate === null ? "—" : `${attendanceRate}%`}</span>
                  <span className="mt-0.5 text-[12.5px] font-semibold text-muted">attendance</span>
                </>
              }
            />
            <div className="w-full flex-1">
              <DonutKey segments={attendanceSegments(marks)} showZero />
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}

function OneCoach({ n, today }: { n: CoachNumbers; today: string }) {
  const t = tally(n.sessions, today);
  const weeks = [...tallyBy(n.sessions, today, (s) => String(s.teachingWeek))].map(([w, tw]) => ({ week: Number(w), t: tw })).sort((a, b) => a.week - b.week);
  const classes = [...tallyBy(n.sessions, today, sessionClass)].map(([label, tc]) => ({ label, t: tc })).sort((a, b) => byClass(a.label, b.label));
  const counts = n.sessions.filter((s) => s.studentsPresent !== null);
  const avgStudents = counts.length ? Math.round(counts.reduce((s, x) => s + (x.studentsPresent ?? 0), 0) / counts.length) : null;
  const groups = new Set(n.sessions.map((s) => s.groupLabel));

  return (
    <>
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <Card className="flex items-center gap-4 border-l-4 border-l-[#4CBB17] p-5">
          <Avatar name={n.coach.name} size={64} photo={n.coach.photoUrl} />
          <div className="min-w-0 flex-1">
            <div className="text-[1.625rem] font-black leading-tight text-content">{n.coach.name}</div>
            <div className="text-[15px] text-content">Sport: {n.coach.sport ?? "not set"}</div>
          </div>
          <div className="text-[14px] text-content">
            <div>
              Joining date: <b>{n.coach.joiningDate ? shortDay(n.coach.joiningDate) : "—"}</b>
            </div>
            <div className="mt-1">
              Status: <StatusPill value={n.coach.status} />
            </div>
          </div>
        </Card>
        <StatTile label="Sessions" value={t.total} sub={`${t.due} due so far`} icon="calendar" tone="blue" />
        <StatTile label="Completed" value={t.Done} icon="check-circle" tone="green" />
        <StatTile label="Postponed" value={t.Postponed} icon="clock" tone="orange" />
        <StatTile label="Cancelled or not done" value={t.Missed} icon="cancel" tone="red" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[5fr_7fr]">
        <Panel title="Session Status Overview">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <Donut
              segments={statusSegments(t)}
              label={`Session status for ${n.coach.name}`}
              center={
                <>
                  <span className="text-[1.875rem] font-black leading-none tabular-nums">{n.rate === null ? "—" : `${n.rate}%`}</span>
                  <span className="mt-1 text-[13px] font-semibold text-muted">Completion</span>
                </>
              }
            />
            <div className="w-full flex-1">
              <DonutKey segments={statusSegments(t)} />
            </div>
          </div>
        </Panel>
        <Panel title="Attendance Overview">
          <div className="grid gap-4 sm:grid-cols-3">
            <Big icon="users" value={n.attendance === null ? "—" : `${n.attendance}%`} label="Coach attendance" />
            <Big icon="school" value={String(groups.size)} label="Classes assigned" />
            <Big icon="users" value={avgStudents === null ? "—" : String(avgStudents)} label="Avg. students per session" />
          </div>
          <p className="mt-4 text-[13.5px] text-muted">
            {n.daysWorked} of {n.workingDays} working days worked
            {(["Half Day", "Leave", "Absent", "Late"] as const)
              .map((st) => [st, n.marks.filter((m) => m.status === st).length] as const)
              .filter(([, count]) => count > 0)
              .map(([st, count]) => `, ${count} ${st === "Half Day" ? `half day${count === 1 ? "" : "s"}` : st === "Leave" ? "on leave" : st.toLowerCase()}`)
              .join("")}
            .
          </p>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Weekly Workload (Sessions)">
          <GroupedBars
            groups={weeks.map((w) => ({ label: `W${w.week}`, sub: weekDates(w.week), values: [w.t.total] }))}
            series={[{ label: "Sessions", color: "#2F7CF6" }]}
            height={180}
            tableHeading="Week"
          />
        </Panel>
        <Card className="overflow-hidden">
          <div className="px-5 pb-3 pt-5">
            <h2 className="flex items-center gap-3 text-[1.25rem] font-extrabold text-content">
              Class-wise Session Summary <span aria-hidden className="h-[3px] w-9 rounded-full bg-klutch-orange" />
            </h2>
          </div>
          <Table className="rounded-none">
            <THead>
              <Th>Class</Th>
              <Th align="center">Sessions</Th>
              <Th align="center">Completed</Th>
              <Th align="center">Postponed</Th>
              <Th align="center">Cancelled</Th>
              <Th align="center">Avg. students</Th>
            </THead>
            <tbody>
              {classes.map((c) => {
                const list = n.sessions.filter((s) => sessionClass(s) === c.label && s.studentsPresent !== null);
                return (
                  <Tr key={c.label}>
                    <Td className="font-bold">{c.label}</Td>
                    <Td align="center">{c.t.total}</Td>
                    <Td align="center" className="bg-[#E3F5E6]/60 font-bold">
                      {c.t.Done}
                    </Td>
                    <Td align="center" className="bg-[#FFF0DC]/60">
                      {c.t.Postponed}
                    </Td>
                    <Td align="center" className="bg-[#FDE8E8]/60">
                      {c.t.Missed}
                    </Td>
                    <Td align="center" className="bg-[#E3EEFF]/60">
                      {list.length ? Math.round(list.reduce((s, x) => s + (x.studentsPresent ?? 0), 0) / list.length) : "—"}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      </div>
      {n.coach.joiningDate && n.coach.joiningDate > PROGRAMME.startDate && (
        <p className="flex items-center gap-2 text-[13.5px] text-muted">
          <Icon name="info" size={15} /> {n.coach.name} joined on {shortDay(n.coach.joiningDate)}; earlier sessions went to the other {n.coach.sport?.toLowerCase()} coach.
        </p>
      )}
    </>
  );
}

function Big({ icon, value, label }: { icon: "users" | "school"; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-elevated px-4 py-4">
      <Icon name={icon} size={32} className="shrink-0 text-[#2563EB]" />
      <div>
        <div className="text-[1.875rem] font-black leading-none tabular-nums text-content">{value}</div>
        <div className="mt-1 text-[13.5px] font-semibold text-muted">{label}</div>
      </div>
    </div>
  );
}

// Late shows only when the dashboard has late marks from before the sheet
// took over attendance; the sheet marks P, HD, L, A and H.
function attendanceSegments(marks: CoachAttendance[]) {
  const count = (st: AttendanceStatus) => marks.filter((m) => m.status === st).length;
  return [
    { label: "Present", value: count("Present"), color: "#4CBB17" },
    ...(count("Late") ? [{ label: "Late", value: count("Late"), color: "#E07B00" }] : []),
    { label: "Half day", value: count("Half Day"), color: BUCKET_HEX.Postponed },
    { label: "Leave", value: count("Leave"), color: BUCKET_HEX["Not reported"] },
    { label: "Absent", value: count("Absent"), color: BUCKET_HEX.Missed },
  ];
}
