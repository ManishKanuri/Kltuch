"use client";

// Coach Attendance (deck page 14), for admins and the school: a month at a
// time. The overview band and the coach-wise summary cover the month's working
// days up to the last day marked; the daily register shows a week of the month,
// or the whole month, day by day, as the session sheet's Coach Attendance tab
// marks it (P, HD, L, A, H). The dashboard reads the tab every minute
// (src/lib/sheet-pull.ts). Admins can also mark a day in the register: it's
// saved, then written straight into that cell of the sheet
// (src/lib/sheet-push.ts). The school only views.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { WEEKDAYS, addDays, isoWeekday, monthLabel, mondayOf, rangeLabel, shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { SHEET_MARK, type PushResult } from "@/lib/sheet-push";
import { workedDay, workingDay, type AttendanceStatus, type Coach } from "@/lib/types";
import { Icon, type IconName } from "@/components/icons";
import { Donut } from "@/components/charts";
import { Avatar, BannerTitle, Card, IconButton, Meter, Note, PageHeader, Panel, Pill, SecondaryButton, Table, Td, Th, THead, Tr, type PillTone } from "@/components/ui";
import { exportXlsx, takes, teamInOrder } from "./shared";

// Each mark is a filled box with its own letter or icon, so no mark depends on
// colour alone. Present, leave and absent are also the split chart's colours:
// as a set they stay apart for protan, deutan and tritan colour vision (OKLab
// ΔE ≥ 12.7; a brighter red fell to 5.4 against the green for protan vision).
type MarkStyle = { box: string; letter: string; icon?: IconName };
const MARK_STYLE: Record<AttendanceStatus, MarkStyle> = {
  Present: { box: "bg-[#2E9B3B] text-white", icon: "check", letter: "P" },
  "Half Day": { box: "bg-[#2563EB] text-white", letter: "HD" },
  Late: { box: "bg-[#FFE2BF] text-[#8A4B00]", icon: "clock", letter: "Late" },
  Leave: { box: "bg-[#FFC940] text-[#4A3000]", letter: "L" },
  Absent: { box: "bg-[#A61B1B] text-white", letter: "A" },
  Holiday: { box: "bg-[#EEE8FD] text-[#5B32C7]", letter: "H" },
};
const SPLIT_HEX = { present: "#2E9B3B", leave: "#FFC940", absent: "#A61B1B" };
const LABEL: Record<AttendanceStatus, string> = { Present: "Present", Late: "Late", "Half Day": "Half day", Leave: "Leave", Absent: "Absent", Holiday: "Holiday" };
const STATUSES = ["Present", "Late", "Half Day", "Leave", "Absent", "Holiday"] as const;
// What an admin can mark: the sheet's own marks (Late only shows on old marks).
const MARKABLE: AttendanceStatus[] = ["Present", "Half Day", "Leave", "Absent", "Holiday"];
// The register's key, in the order the sheet's marks are usually read.
const KEY: AttendanceStatus[] = ["Present", "Leave", "Absent", "Half Day", "Holiday"];

type View = "week" | "month";
type MarkOf = (coachId: string, date: string) => { status: AttendanceStatus } | undefined;

/** "4" -> "04", as the overview's figures read. */
const two = (n: number) => String(n).padStart(2, "0");
/** "90%", or "97.2%" when it isn't a whole number. */
const pct = (rate: number) => `${Number.isInteger(Math.round(rate * 10) / 10) ? Math.round(rate) : rate.toFixed(1)}%`;

/** Full attendance reads green, most of it blue, then orange, then red. */
function rateTone(rate: number): { pill: PillTone; bar: string } {
  if (rate >= 95) return { pill: "green", bar: "bg-[#2E9B3B]" };
  if (rate >= 85) return { pill: "blue", bar: "bg-[#2563EB]" };
  if (rate >= 70) return { pill: "orange", bar: "bg-[#F28500]" };
  return { pill: "red", bar: "bg-[#C42828]" };
}

/** A coach's working marks over some dates, up to today. Half days count as worked. */
function tallyDays(coachId: string, dates: string[], today: string, markOf: MarkOf) {
  const all = dates
    .filter((d) => d <= today)
    .map((d) => markOf(coachId, d)?.status)
    .filter((m): m is AttendanceStatus => !!m);
  const working = all.filter(workingDay);
  return {
    marked: working.length,
    worked: working.filter(workedDay).length,
    halfDays: working.filter((m) => m === "Half Day" || m === "Late").length,
    leave: working.filter((m) => m === "Leave").length,
    absent: working.filter((m) => m === "Absent").length,
  };
}
type Tally = ReturnType<typeof tallyDays>;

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
  const thisMonth = months.includes(today.slice(0, 7)) ? today.slice(0, 7) : today < PROGRAMME.startDate ? months[0] : months[months.length - 1];
  const [month, setMonthState] = useState(thisMonth);
  const [view, setView] = useState<View>("week");

  // The weeks that touch the month, Monday to Saturday.
  const weeks = useMemo(() => {
    const list: string[] = [];
    for (let m = mondayOf(`${month}-01`); m.slice(0, 7) <= month; m = addDays(m, 7)) list.push(m);
    return list;
  }, [month]);
  // The register opens on the latest week with marks: this week once the sheet
  // has marked a day of it, else the week of the month's last marked day. A
  // future month opens on its first week. Null until someone picks a week.
  const [pickedWeek, setPickedWeek] = useState<number | null>(null);
  const lastMarked = attendance
    .filter((a) => a.date.startsWith(month) && a.date <= today && workingDay(a.status) && coaches.some((c) => c.id === a.coachId))
    .reduce((last, a) => (a.date > last ? a.date : last), "");
  const autoWeek = (() => {
    if (month > today.slice(0, 7)) return 0;
    const thisWeek = mondayOf(today);
    const week = lastMarked && lastMarked < thisWeek ? mondayOf(lastMarked) : month === today.slice(0, 7) ? thisWeek : weeks[weeks.length - 1];
    return Math.max(0, weeks.indexOf(week));
  })();
  const weekIndex = Math.min(pickedWeek ?? autoWeek, weeks.length - 1);
  const setWeekIndex = (i: number) => setPickedWeek(i);
  const setMonth = (m: string) => {
    setMonthState(m);
    setPickedWeek(null);
  };
  const monday = weeks[weekIndex];
  const weekDays = [0, 1, 2, 3, 4, 5].map((n) => addDays(monday, n));
  // Every Monday-to-Saturday date of the month.
  const monthDays = useMemo(() => {
    const list: string[] = [];
    for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) if (isoWeekday(d) <= 6) list.push(d);
    return list;
  }, [month]);

  const markOf: MarkOf = (coachId, date) => attendance.find((a) => a.coachId === coachId && a.date === date);
  // The month's team: today's coaches, and anyone who left but was marked that month.
  const team = teamInOrder(
    coaches.filter((c) => c.status === "Active" || attendance.some((a) => a.coachId === c.id && a.date.startsWith(month) && workingDay(a.status)))
  );

  // The overview counts the month's working marks up to today; holidays aside.
  const marks = attendance.filter((a) => a.date.startsWith(month) && a.date <= today && workingDay(a.status) && team.some((c) => c.id === a.coachId));
  const markedDays = [...new Set(marks.map((m) => m.date))].sort();
  const upTo = markedDays[markedDays.length - 1];
  const worked = marks.filter((m) => workedDay(m.status)).length;
  const halfDays = marks.filter((m) => m.status === "Half Day" || m.status === "Late").length;
  const leave = marks.filter((m) => m.status === "Leave");
  const absent = marks.filter((m) => m.status === "Absent");
  const rate = marks.length ? (worked / marks.length) * 100 : null;
  const coachesWith = (list: typeof marks) => {
    const n = new Set(list.map((m) => m.coachId)).size;
    return `(${n} ${n === 1 ? "Coach" : "Coaches"})`;
  };
  // The key lists Late only if the dashboard has late marks from before.
  const key = attendance.some((a) => a.status === "Late") ? [...KEY.slice(0, 3), "Late" as const, ...KEY.slice(3)] : KEY;

  const registerDays = view === "week" ? weekDays : monthDays;

  function exportPeriod() {
    exportXlsx(`KLUTCH coach attendance ${view === "week" ? `week of ${weekDays[0]}` : month}.xlsx`, [
      {
        sheet: view === "week" ? `Week of ${weekDays[0]}` : monthLabel(month),
        rows: [
          ["Coach", "Sport", ...registerDays.map(shortDay), ...STATUSES.map((st) => LABEL[st])],
          ...team.map((c) => {
            const mine = registerDays.map((d) => markOf(c.id, d)?.status ?? "");
            return [c.name, c.sport ?? "", ...mine, ...STATUSES.map((st) => mine.filter((m) => m === st).length)];
          }),
        ],
      },
    ]);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Coach Attendance" sub="Coach presence, leave and attendance overview" actions={<MonthPicker months={months} value={month} onChange={setMonth} />} />

      {/* Monthly overview */}
      <Card className="overflow-hidden">
        <BannerTitle
          right={
            <>
              {upTo ? `Up to ${shortDay(upTo).split(" ").slice(1).join(" ")} ${upTo.slice(0, 4)}` : "No days marked yet"}
              <span aria-hidden className="mx-2.5 text-white/40">
                |
              </span>
              {team.length} {team.length === 1 ? "Coach" : "Coaches"}
            </>
          }
        >
          MONTHLY OVERVIEW
        </BannerTitle>
        <div className="grid grid-cols-2 gap-px bg-line/80 lg:grid-cols-3 [@media(min-width:1400px)]:grid-cols-6">
          <OverviewTile icon="users" tone="blue" label="Total Coaches" value={two(team.length)} sub={monthLabel(month)} />
          <OverviewTile icon="calendar" tone="purple" label="Working Days (Elapsed)" value={two(markedDays.length)} sub="Holidays left out" />
          <OverviewTile
            icon="target"
            tone="green"
            label="Team Attendance"
            value={rate === null ? "–" : pct(rate)}
            sub={marks.length ? `${worked} of ${marks.length} coach-days` : "Nothing marked yet"}
          />
          <OverviewTile icon="check-circle" tone="navy" label="Total Days Worked" value={two(worked)} sub={halfDays ? `Including ${halfDays} half day${halfDays === 1 ? "" : "s"}` : "Coach-days present"} />
          <OverviewTile icon="calendar-x" tone="yellow" label="Approved Leave" value={two(leave.length)} sub={coachesWith(leave)} />
          <OverviewTile icon="cancel" tone="red" label="Total Absent Days" value={two(absent.length)} sub={coachesWith(absent)} />
        </div>
      </Card>

      <div className="grid gap-6 [@media(min-width:1400px)]:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Panel title="Coach-wise Monthly Summary" sub={`${monthLabel(month)}, working days up to the last day marked.`}>
          <MonthSummary coaches={team} days={monthDays} today={today} markOf={markOf} />
        </Panel>
        <Panel title="Attendance Split (Coach-Days)" sub={`Every coach's working days in ${monthLabel(month)}, so far.`}>
          <AttendanceSplit present={worked} halfDays={halfDays} leave={leave.length} absent={absent.length} rate={rate} />
        </Panel>
      </div>

      {/* Daily register */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 pb-4 pt-5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-3 text-[1.1875rem] font-extrabold leading-tight tracking-[-0.01em] text-content">
              Daily Attendance Register
              <span aria-hidden className="h-[3px] w-9 shrink-0 rounded-full bg-klutch-orange" />
            </h2>
            <p className="mt-1 max-w-[62ch] text-[13.5px] text-muted">
              {canMark
                ? "Pick a day to mark it: it goes straight into the session sheet’s Coach Attendance tab. A mark made in the sheet shows here within a minute."
                : "Marked in the session sheet’s Coach Attendance tab (P, HD, L, A or H). A change there shows here within a minute."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {view === "week" ? (
              <div className="flex items-center gap-1.5">
                <IconButton icon="chevron-left" label="Previous week" onClick={() => setWeekIndex(Math.max(0, weekIndex - 1))} disabled={weekIndex === 0} />
                <span className="min-w-[10.5rem] text-center text-[15px] font-bold text-content" aria-live="polite">
                  Week of {rangeLabel(weekDays[0], weekDays[5])}
                </span>
                <IconButton
                  icon="chevron-right"
                  label="Next week"
                  onClick={() => setWeekIndex(Math.min(weeks.length - 1, weekIndex + 1))}
                  disabled={weekIndex >= weeks.length - 1}
                />
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <IconButton icon="chevron-left" label="Previous month" onClick={() => setMonth(months[months.indexOf(month) - 1])} disabled={month === months[0]} />
                <span className="min-w-[10.5rem] text-center text-[15px] font-bold text-content" aria-live="polite">
                  {monthLabel(month)}
                </span>
                <IconButton
                  icon="chevron-right"
                  label="Next month"
                  onClick={() => setMonth(months[months.indexOf(month) + 1])}
                  disabled={month === months[months.length - 1]}
                />
              </div>
            )}
            <ViewToggle value={view} onChange={setView} />
            <SecondaryButton icon="download" onClick={exportPeriod}>
              Export (Excel)
            </SecondaryButton>
          </div>
        </div>
        <div className="px-5">
          <Register
            compact={view === "month"}
            coaches={team}
            days={registerDays}
            today={today}
            markOf={markOf}
            hasSessions={(id, d) => sessions.some((s) => takes(s, id) && s.date === d && s.status !== "Holiday")}
            onMark={canMark ? mark : undefined}
            sending={sending}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-[14px] font-semibold text-content">
          {key.map((st) => (
            <span key={st} className="flex items-center gap-2">
              <MarkBox status={st} size={26} />
              {LABEL[st] === "Half day" ? "Half Day" : LABEL[st]} ({SHEET_MARK[st]})
            </span>
          ))}
          <span className="flex items-center gap-2 text-muted">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-dashed border-line">
              <span className="h-1.5 w-1.5 rounded-full bg-faint" />
            </span>
            Not marked yet (dot: had sessions)
          </span>
        </div>
      </Card>
      <Note>Attendance is based on working days only (excludes holidays): the days worked, present or half day, out of the days marked.</Note>
    </div>
  );
}

function MonthPicker({ months, value, onChange }: { months: string[]; value: string; onChange: (m: string) => void }) {
  return (
    <label className="relative flex h-11 items-center gap-2 rounded-xl border border-line bg-surface pl-3.5 pr-10 shadow-card focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
      <Icon name="calendar" size={18} className="text-accent" />
      <span className="sr-only">Month</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="cursor-pointer appearance-none bg-transparent text-[15px] font-bold text-content outline-none">
        {months.map((m) => (
          <option key={m} value={m}>
            {monthLabel(m)}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" size={16} className="pointer-events-none absolute right-3.5 text-muted" />
    </label>
  );
}

function ViewToggle({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  const options: { value: View; label: string }[] = [
    { value: "week", label: "Weekly" },
    { value: "month", label: "Monthly" },
  ];
  return (
    <div role="group" aria-label="Register view" className="flex rounded-xl border border-line bg-elevated p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded-lg px-3.5 py-1.5 text-[14px] font-bold transition-colors ${
            value === o.value ? "bg-klutch-navy-2 text-white shadow-card" : "text-muted hover:text-content"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const TILE_CHIP = {
  blue: "bg-[#E3EEFF] text-[#0050C8]",
  purple: "bg-[#F0E9FF] text-[#6B2BD9]",
  green: "bg-[#E3F5E6] text-[#16733A]",
  navy: "bg-[#E6EAF2] text-[#1F2A44]",
  yellow: "bg-[#FFF4CC] text-[#6E4E00]",
  red: "bg-[#FDE8E8] text-[#A61B1B]",
} as const;

// Six across from 1400px wide: the label sits beside the icon, two lines at
// most, so the figures line up across the row.
function OverviewTile({ icon, tone, label, value, sub }: { icon: IconName; tone: keyof typeof TILE_CHIP; label: string; value: string; sub: string }) {
  return (
    <div className="bg-surface px-5 py-4">
      <div className="flex min-h-9 items-center gap-2.5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TILE_CHIP[tone]}`}>
          <Icon name={icon} size={19} strokeWidth={1.9} />
        </span>
        <span className="text-[13.5px] font-semibold leading-tight text-muted">{label}</span>
      </div>
      <div className="mt-3 text-[2rem] font-black leading-none tracking-[-0.02em] tabular-nums text-content">{value}</div>
      <div className="mt-1.5 text-[12.5px] font-medium text-muted">{sub}</div>
    </div>
  );
}

function CoachCell({ coach: c, index }: { coach: Coach; index: number }) {
  return (
    <span className="flex items-center gap-3">
      <Avatar name={c.name} size={36} index={index} photo={c.photoUrl} />
      <span>
        <span className="block text-[15px] font-extrabold">{c.name}</span>
        <span className="text-[12.5px] text-muted">
          {c.sport ?? "No sport set"}
          {c.status !== "Active" && " (former)"}
        </span>
      </span>
    </span>
  );
}

function CountPill({ n, tone }: { n: number; tone: PillTone }) {
  return <Pill tone={n > 0 ? tone : "grey"}>{two(n)}</Pill>;
}

function MonthSummary({ coaches, days, today, markOf }: { coaches: Coach[]; days: string[]; today: string; markOf: MarkOf }) {
  return (
    <Table>
      <THead>
        <Th>#</Th>
        <Th>Coach (Sport)</Th>
        <Th align="center">Worked</Th>
        <Th align="center">Leave</Th>
        <Th align="center">Absent</Th>
        <Th>Attendance %</Th>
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
              <Td align="center">
                <Pill tone={t.worked > 0 ? "green" : "grey"}>{two(t.worked)}</Pill>
              </Td>
              <Td align="center">
                <CountPill n={t.leave} tone="yellow" />
              </Td>
              <Td align="center">
                <CountPill n={t.absent} tone="red" />
              </Td>
              <Td className="min-w-[10rem]">
                <RateBar t={t} />
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

function RateBar({ t }: { t: Tally }) {
  if (!t.marked) return <span className="text-[13.5px] text-muted">Not marked yet</span>;
  const rate = (t.worked / t.marked) * 100;
  return (
    <span className="flex items-center gap-3">
      <span className="w-14 text-[15px] font-extrabold tabular-nums">{pct(rate)}</span>
      <span className="min-w-[5rem] flex-1">
        <Meter value={rate} color={rateTone(rate).bar} label={`${pct(rate)}: worked ${t.worked} of ${t.marked} days marked`} />
      </span>
    </span>
  );
}

function AttendanceSplit({ present, halfDays, leave, absent, rate }: { present: number; halfDays: number; leave: number; absent: number; rate: number | null }) {
  const total = present + leave + absent;
  const rows = [
    { label: halfDays ? `Present (${halfDays} half day${halfDays === 1 ? "" : "s"})` : "Present", value: present, color: SPLIT_HEX.present },
    { label: "Approved Leave", value: leave, color: SPLIT_HEX.leave },
    { label: "Absent", value: absent, color: SPLIT_HEX.absent },
  ];
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-5 py-2">
      <Donut
        segments={rows}
        size={184}
        thickness={26}
        label={`Coach-days: ${rows.map((r) => `${r.label} ${r.value}`).join(", ")}`}
        format={(v) => (total ? pct((v / total) * 100) : "0%")}
        center={
          <>
            <span className="text-[2rem] font-black leading-none tabular-nums text-content">{rate === null ? "–" : pct(rate)}</span>
            <span className="mt-1 text-[13px] font-semibold text-muted">Attendance</span>
          </>
        }
      />
      <ul className="min-w-[13rem] max-w-[26rem] flex-1 space-y-3 text-[15px]">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2.5">
            <span className="h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ background: r.color }} />
            <span className="font-semibold text-content">{r.label}</span>
            <span className="ml-auto pl-3 font-extrabold tabular-nums text-content">{two(r.value)}</span>
          </li>
        ))}
        <li className="flex items-center gap-2.5 border-t border-line pt-3">
          <span className="font-bold text-content">Total Coach-Days</span>
          <span className="ml-auto pl-3 font-black tabular-nums text-content">{two(total)}</span>
        </li>
      </ul>
    </div>
  );
}

function MarkBox({ status, size = 40 }: { status: AttendanceStatus; size?: number }) {
  const style = MARK_STYLE[status];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-md font-black ${style.box}`} style={{ width: size, height: size, fontSize: size < 30 ? 11.5 : style.letter.length > 1 ? 13 : 15 }}>
      {style.icon ? <Icon name={style.icon} size={Math.round(size * 0.55)} strokeWidth={3} /> : style.letter}
    </span>
  );
}

function Register({
  compact,
  coaches,
  days,
  today,
  markOf,
  hasSessions,
  onMark,
  sending,
}: {
  compact: boolean;
  coaches: Coach[];
  days: string[];
  today: string;
  markOf: MarkOf;
  hasSessions: (coachId: string, date: string) => boolean;
  onMark?: (coach: Coach, date: string, status: AttendanceStatus | null) => void;
  sending: Set<string>;
}) {
  const size = compact ? 30 : 40;
  // The coach stays in sight while the days scroll past (the month, or a week on a phone).
  const stick = "sticky left-0 z-[1]";
  // The serial number only where the week fits beside it.
  const serial = compact ? "hidden" : "hidden pr-2 [@media(min-width:1400px)]:table-cell";
  return (
    <Table>
      <THead>
        <Th className={serial}>S. No</Th>
        <Th className={`${stick} bg-klutch-navy-2`}>Coach</Th>
        {days.map((d) => (
          <Th key={d} align="center" className={compact ? "px-0.5" : "px-1"}>
            {WEEKDAYS[isoWeekday(d) - 1]}
            <span className="block text-[12.5px] font-medium text-white/80">{compact ? Number(d.slice(8)) : shortDay(d).split(" ").slice(1).join(" ")}</span>
          </Th>
        ))}
        <Th align="center" className="px-2.5">
          Worked
        </Th>
        <Th align="center" className="px-2.5">
          Leave
        </Th>
        <Th align="center" className="px-2.5">
          Absent
        </Th>
        <Th align="center" className="px-2.5">
          Attendance
        </Th>
      </THead>
      <tbody>
        {coaches.map((c, i) => {
          const t = tallyDays(c.id, days, today, markOf);
          const rate = t.marked ? (t.worked / t.marked) * 100 : null;
          return (
            <Tr key={c.id}>
              <Td className={`${serial} text-muted`}>{i + 1}</Td>
              <Td className={`${stick} bg-surface`}>
                <CoachCell coach={c} index={i} />
              </Td>
              {days.map((d) => (
                <Td key={d} align="center" className={compact ? "px-0.5" : "px-1"}>
                  <DayCell
                    coach={c}
                    date={d}
                    size={size}
                    future={d > today}
                    status={markOf(c.id, d)?.status}
                    busy={hasSessions(c.id, d)}
                    onMark={onMark}
                    sending={sending.has(`${c.id}|${d}`)}
                  />
                </Td>
              ))}
              <Td align="center" className="px-2.5 text-[16px] font-bold">
                {t.worked}
              </Td>
              <Td align="center" className="px-2.5 text-[16px] font-bold">
                {t.leave}
              </Td>
              <Td align="center" className="px-2.5 text-[16px] font-bold">
                {t.absent}
              </Td>
              <Td align="center" className="px-2.5">
                {rate === null ? <span className="text-[13.5px] text-muted">Not marked</span> : <Pill tone={rateTone(rate).pill}>{pct(rate)}</Pill>}
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

function DayCell({
  coach: c,
  date,
  size,
  future,
  status,
  busy,
  onMark,
  sending,
}: {
  coach: Coach;
  date: string;
  size: number;
  future: boolean;
  status?: AttendanceStatus;
  busy: boolean;
  onMark?: (coach: Coach, date: string, status: AttendanceStatus | null) => void;
  sending: boolean;
}) {
  const title = `${shortDay(date)}: ${status ? LABEL[status] : "not marked"}${busy ? ", had sessions" : ""}`;
  const empty = (
    <span
      className={`flex items-center justify-center rounded-md ${future ? "bg-elevated/60" : "border border-dashed border-line"}`}
      style={{ width: size, height: size }}
    >
      {!future && busy && <span className="h-1.5 w-1.5 rounded-full bg-faint" />}
    </span>
  );
  const inside = status ? <MarkBox status={status} size={size} /> : empty;
  const wrap = "relative mx-auto flex w-fit";
  if (!onMark)
    return (
      <span role="img" aria-label={`${c.name}, ${title}`} title={title} className={wrap}>
        {inside}
      </span>
    );
  return (
    // A native list over the cell: works by mouse, keyboard and touch.
    <label
      title={title}
      className={`${wrap} cursor-pointer rounded-md focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent hover:brightness-95 ${sending ? "animate-pulse" : ""}`}
    >
      {inside}
      <select
        aria-label={`${c.name}, ${shortDay(date)}`}
        value={status ?? ""}
        disabled={sending}
        onChange={(e) => onMark(c, date, (e.target.value || null) as AttendanceStatus | null)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      >
        <option value="">Not marked</option>
        {(status === "Late" ? [...MARKABLE, "Late" as const] : MARKABLE).map((st) => (
          <option key={st} value={st}>
            {LABEL[st]} ({SHEET_MARK[st]})
          </option>
        ))}
      </select>
    </label>
  );
}
