"use client";

// Session Management (deck pages 7, 13, 17), admin only: record and edit
// sessions in the register, add extra sessions, close a school day, and run
// the weekly timetable.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { tally } from "@/lib/analytics";
import { WEEKDAYS, addDays, shortDay, todayISO } from "@/lib/dates";
import {
  CURRICULUM,
  HOLIDAYS,
  PERIODS,
  PROGRAMME,
  blockOf,
  coachBySport,
  sectionOf,
  sportFor,
  teachingWeek,
  weekStart,
} from "@/lib/programme";
import { SPORTS, type Session, type SessionStatus, type Sport } from "@/lib/types";
import { Icon } from "@/components/icons";
import { RecordDialog, timeRange } from "@/components/session";
import {
  Card,
  Empty,
  Field,
  FilterBar,
  FilterSelect,
  IconButton,
  Modal,
  ModalHeader,
  Note,
  PageHeader,
  Pagination,
  Panel,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  SPORT_HEX,
  StatTile,
  Table,
  Td,
  Th,
  THead,
  TileRow,
  Tr,
  usePaging,
} from "@/components/ui";
import { ALL, applyFilter, exportXlsx, sessionClass, sessionRows, useFilterOptions, useSessionFilter, weekDates } from "./shared";

type Tab = "register" | "timetable";

export default function SessionManagement() {
  const [tab, setTab] = useState<Tab>("register");
  const [adding, setAdding] = useState(false);
  const [closing, setClosing] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="clipboard"
        title="Session Management"
        sub="Plan, update and manage PET session records."
        actions={
          <>
            <SecondaryButton icon="calendar-x" onClick={() => setClosing(true)}>
              School closed
            </SecondaryButton>
            <PrimaryButton icon="plus" onClick={() => setAdding(true)}>
              Add session
            </PrimaryButton>
          </>
        }
      />

      <div role="tablist" aria-label="Session Management" className="flex gap-2">
        {(
          [
            ["register", "Session records"],
            ["timetable", "Weekly timetable"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`h-11 rounded-xl px-5 text-[15px] font-bold transition-colors ${
              tab === key ? "bg-klutch-blue text-white shadow-card" : "border border-line bg-surface text-content hover:border-klutch-blue"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "register" ? <Register /> : <WeeklyTimetable />}

      {adding && <AddSessionDialog onClose={() => setAdding(false)} />}
      {closing && <SchoolClosedDialog onClose={() => setClosing(false)} />}
    </div>
  );
}

// ---------------- Register ----------------
const STATUS_OPTIONS: { value: SessionStatus; label: string }[] = [
  { value: "Not reported", label: "Not recorded" },
  { value: "Done", label: "Completed" },
  { value: "Postponed", label: "Postponed" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Not Done", label: "Not done" },
];

const STATUS_SELECT_TONE: Record<SessionStatus, string> = {
  Done: "border-[#BFE5C5] bg-[#E3F5E6] text-[#16733A]",
  Postponed: "border-[#FFD9A8] bg-[#FFF0DC] text-[#A65800]",
  Cancelled: "border-[#F8C4C4] bg-[#FDE8E8] text-[#C42828]",
  "Not Done": "border-[#F8C4C4] bg-[#FDE8E8] text-[#C42828]",
  "Not reported": "border-line bg-surface text-content",
};

function Register() {
  const { sessions, coaches, coachName, updateSession, toast } = useStore();
  const today = todayISO();
  const thisWeek = teachingWeek(today);
  const { filter, set, reset } = useSessionFilter({
    week: thisWeek && sessions.some((s) => s.teachingWeek === thisWeek) ? String(thisWeek) : ALL,
  });
  const options = useFilterOptions(sessions, coaches, filter.cls);
  const [record, setRecord] = useState<{ s: Session; status?: SessionStatus } | null>(null);

  const shown = useMemo(
    () => applyFilter(sessions, filter, today, coachName).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.groupLabel.localeCompare(b.groupLabel)),
    [sessions, filter, today, coachName]
  );
  const paging = usePaging(shown, 10, JSON.stringify(filter));
  const t = tally(shown, today);
  const share = (n: number) => (t.due ? `(${((n / t.due) * 100).toFixed(1)}%)` : undefined);
  const missed = shown.filter((s) => s.status === "Cancelled" || s.status === "Not Done").length;

  async function changeStatus(s: Session, status: SessionStatus) {
    if (status === "Postponed" || status === "Cancelled" || status === "Not Done") return setRecord({ s, status });
    if (await updateSession(s.id, { status, ...(status === "Not reported" ? { actualDate: null, studentsPresent: null } : {}) })) {
      toast(`${s.groupLabel} on ${shortDay(s.date)} saved as ${status === "Done" ? "completed" : "not recorded"}`);
    }
  }

  async function changeSport(s: Session, sport: Sport) {
    const step = CURRICULUM[sport][s.weekInBlock - 1];
    if (await updateSession(s.id, { sport, curriculumCode: step.code, lesson: step.lesson })) toast(`${s.groupLabel} on ${shortDay(s.date)} now ${sport}`);
  }

  async function changeCoach(s: Session, coachId: string) {
    if (await updateSession(s.id, { coachId: coachId || null })) toast(`${s.groupLabel} on ${shortDay(s.date)}: ${coachName(coachId || null)}`);
  }

  async function changeStudents(s: Session, raw: string) {
    const value = raw.trim() === "" ? null : Number(raw);
    if (value === s.studentsPresent) return;
    if (value !== null && (!Number.isInteger(value) || value < 0 || value > 300)) return toast("Students taking part should be a whole number up to 300.");
    if (await updateSession(s.id, { studentsPresent: value })) toast(`Students saved for ${s.groupLabel} on ${shortDay(s.date)}`);
  }

  return (
    <>
      <TileRow cols={5}>
        <StatTile label="Total sessions" value={t.total} sub={`${t.due} due so far`} icon="calendar" tone="blue" />
        <StatTile label="Completed" value={t.Done} extra={share(t.Done)} icon="check-circle" tone="green" />
        <StatTile label="Postponed" value={t.Postponed} extra={share(t.Postponed)} icon="clock" tone="orange" />
        <StatTile label="Cancelled or not done" value={missed} extra={share(missed)} icon="cancel" tone="red" />
        <StatTile label="Not recorded" value={t["Not reported"]} sub="Past sessions to record" icon="clipboard" tone="purple" />
      </TileRow>

      <FilterBar
        actions={
          <>
            <SecondaryButton icon="refresh" onClick={reset}>
              Reset
            </SecondaryButton>
            <SecondaryButton
              icon="download"
              onClick={() => exportXlsx(`KLUTCH session records ${today}.xlsx`, [{ sheet: "Sessions", rows: sessionRows(shown, today, coachName, true) }])}
            >
              Export (Excel)
            </SecondaryButton>
          </>
        }
      >
        <FilterSelect label="Week" value={filter.week} onChange={(v) => set("week", v)} options={options.weeks} width="w-52" />
        <label className="block w-44">
          <span className="mb-1.5 block text-[14px] font-bold text-content">Date</span>
          <input type="date" value={filter.date} min={PROGRAMME.startDate} max={PROGRAMME.endDate} onChange={(e) => set("date", e.target.value)} className="k-field" />
        </label>
        <FilterSelect label="Class" value={filter.cls} onChange={(v) => set("cls", v)} options={options.classes} width="w-36" />
        <FilterSelect label="Section" value={filter.section} onChange={(v) => set("section", v)} options={options.sections} width="w-36" />
        <FilterSelect label="Sport" value={filter.sport} onChange={(v) => set("sport", v)} options={options.sports} width="w-36" />
        <FilterSelect label="Coach" value={filter.coach} onChange={(v) => set("coach", v)} options={options.coaches} width="w-40" />
        <FilterSelect label="Status" value={filter.status} onChange={(v) => set("status", v)} options={options.statuses} width="w-40" />
      </FilterBar>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <h2 className="text-[1.375rem] font-extrabold text-content">Session records</h2>
          <SearchInput value={filter.q} onChange={(v) => set("q", v)} placeholder="Search by class, lesson, coach…" label="Search sessions" />
        </div>
        <div className="px-5">
          <Table>
            <THead>
              <Th className="hidden !px-2.5 2xl:table-cell">S. No.</Th>
              <Th className="!px-2.5">Date</Th>
              <Th className="!px-2.5">Class</Th>
              <Th className="!px-2.5">Section</Th>
              <Th className="!px-2.5">Period</Th>
              <Th className="!px-2.5">Sport</Th>
              <Th className="!px-2.5">Drill / Focus Area</Th>
              <Th className="!px-2.5">Coach</Th>
              <Th className="!px-2.5">Status</Th>
              <Th align="center" className="!px-2.5">
                Students
              </Th>
              <Th align="center" className="!px-2.5">
                Edit
              </Th>
            </THead>
            <tbody>
              {paging.shown.map((s, i) => (
                <Tr key={s.id}>
                  <Td className="hidden !px-2.5 text-muted 2xl:table-cell">{paging.from + i}</Td>
                  <Td className="!px-2.5 font-semibold">
                    {shortDay(s.date)}
                    {HOLIDAYS[s.date] && (
                      <span title={HOLIDAYS[s.date]} className="ml-1.5 inline-flex align-middle text-[#A65800]">
                        <Icon name="info" size={15} />
                        <span className="sr-only">{HOLIDAYS[s.date]}</span>
                      </span>
                    )}
                  </Td>
                  <Td className="!px-2.5 font-bold">{s.grade ?? sessionClass(s)}</Td>
                  <Td className="!px-2.5">{sectionOf(s.groupLabel)}</Td>
                  <Td className="!px-2.5">
                    <span title={timeRange(s)}>P{s.period}</span>
                  </Td>
                  <Td className="!px-2.5">
                    <select
                      value={s.sport ?? ""}
                      onChange={(e) => changeSport(s, e.target.value as Sport)}
                      aria-label={`Sport for ${s.groupLabel} on ${shortDay(s.date)}`}
                      className="k-field h-9 w-32"
                    >
                      {!s.sport && <option value="">To confirm</option>}
                      {SPORTS.map((sp) => (
                        <option key={sp}>{sp}</option>
                      ))}
                    </select>
                  </Td>
                  <Td className="max-w-[9.5rem] truncate !px-2.5" title={s.lesson ?? undefined}>
                    {s.lesson ? (
                      <>
                        <b className="text-accent">{s.curriculumCode}</b> – {s.lesson}
                      </>
                    ) : (
                      <span className="text-muted">To confirm</span>
                    )}
                  </Td>
                  <Td className="!px-2.5">
                    <select
                      value={s.coachId ?? ""}
                      onChange={(e) => changeCoach(s, e.target.value)}
                      aria-label={`Coach for ${s.groupLabel} on ${shortDay(s.date)}`}
                      className="k-field h-9 w-32"
                    >
                      <option value="">No coach</option>
                      {coaches.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Td>
                  <Td className="!px-2.5">
                    <select
                      value={s.status}
                      onChange={(e) => changeStatus(s, e.target.value as SessionStatus)}
                      aria-label={`Status of ${s.groupLabel} on ${shortDay(s.date)}`}
                      className={`k-field h-9 w-36 font-bold ${STATUS_SELECT_TONE[s.status]}`}
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.value === "Not reported" && s.date >= today ? "Upcoming" : o.label}
                        </option>
                      ))}
                    </select>
                    {s.reason && <span className="mt-0.5 block max-w-[10rem] truncate text-[12px] text-muted">{s.reason}</span>}
                  </Td>
                  <Td align="center" className="!px-2.5">
                    <input
                      key={`${s.id}-${s.studentsPresent}`}
                      type="number"
                      min={0}
                      max={300}
                      defaultValue={s.studentsPresent ?? ""}
                      disabled={s.status !== "Done"}
                      onBlur={(e) => changeStudents(s, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                      aria-label={`Students taking part in ${s.groupLabel} on ${shortDay(s.date)}`}
                      placeholder="–"
                      className="k-field h-9 w-16 px-1 text-center"
                    />
                  </Td>
                  <Td align="center" className="!px-2.5">
                    <IconButton icon="edit" label={`Edit ${s.groupLabel} on ${shortDay(s.date)}`} onClick={() => setRecord({ s })} />
                  </Td>
                </Tr>
              ))}
              {paging.total === 0 && <Empty cols={11}>No sessions match these filters.</Empty>}
            </tbody>
          </Table>
        </div>
        <Pagination {...paging} noun="sessions" onPage={paging.setPage} />
      </Card>
      <Note>Changes save as you make them. Students can be filled in once a session is completed. Remarks and reasons are in Edit.</Note>

      {record && <RecordDialog session={record.s} initialStatus={record.status} onClose={() => setRecord(null)} />}
    </>
  );
}

// ---------------- Weekly timetable ----------------
function WeeklyTimetable() {
  const { sessions, slots, coaches, coachName, addSessions, reassignBySport, toast } = useStore();
  const today = todayISO();
  const loadedWeeks = [...new Set(sessions.map((s) => s.teachingWeek))].sort((a, b) => a - b);
  const [week, setWeek] = useState(() => {
    const now = teachingWeek(today);
    return now && loadedWeeks.includes(now) ? now : (loadedWeeks[0] ?? 1);
  });
  const [record, setRecord] = useState<Session | null>(null);
  const monday = weekStart(week);
  const inWeek = sessions.filter((s) => s.teachingWeek === week);
  const block = blockOf(week);
  const periods = Object.keys(PERIODS).map(Number);

  // Coaches' load this block.
  const blockSessions = sessions.filter((s) => s.block === block && s.teachingWeek === week);
  const load = coaches
    .filter((c) => c.status === "Active")
    .map((c) => {
      const mine = blockSessions.filter((s) => s.coachId === c.id);
      return { coach: c, count: mine.length, classes: [...new Set(mine.map((s) => s.groupLabel))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) };
    });

  const [from, setFrom] = useState(addDays(PROGRAMME.firstLoadEnd, 1));
  const [to, setTo] = useState<string>(PROGRAMME.endDate);
  const [adding, setAdding] = useState(false);
  const [result, setResult] = useState("");

  async function add() {
    if (from > to) return toast("The From date must be on or before the To date.");
    setAdding(true);
    const r = await addSessions(from, to);
    setAdding(false);
    if (r) setResult(r.created ? `Added ${r.created} sessions${r.skipped ? `; ${r.skipped} were already there` : ""}.` : `Nothing new: all ${r.skipped} sessions in those dates already exist.`);
  }

  async function reassign() {
    if (!window.confirm("Give every upcoming session that isn't recorded yet its coach by sport? Coaches you changed by hand on those sessions are replaced.")) return;
    const n = await reassignBySport(today);
    if (n !== null) toast(n ? `${n} upcoming session${n === 1 ? "" : "s"} reassigned by sport` : "Every upcoming session already has its coach by sport");
  }

  return (
    <>
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[1.375rem] font-extrabold text-content">
              Week {week} <span className="font-semibold text-muted">({weekDates(week)}), block {block}</span>
            </h2>
            <p className="text-[13.5px] text-muted">The school&rsquo;s PET timetable with this week&rsquo;s coach and status. Open a session to record it.</p>
          </div>
          <div className="flex items-center gap-2">
            <IconButton icon="chevron-left" label="Previous week" onClick={() => setWeek((w) => Math.max(1, w - 1))} />
            <select value={week} onChange={(e) => setWeek(Number(e.target.value))} aria-label="Week" className="k-field w-56">
              {Array.from({ length: PROGRAMME.totalWeeks }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>
                  Week {w} ({weekDates(w)}){loadedWeeks.includes(w) ? "" : ", not added"}
                </option>
              ))}
            </select>
            <IconButton icon="chevron-right" label="Next week" onClick={() => setWeek((w) => Math.min(PROGRAMME.totalWeeks, w + 1))} />
          </div>
        </div>

        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[60rem] border-separate border-spacing-1 text-[13.5px]">
            <thead>
              <tr>
                <th className="w-24 rounded-lg bg-klutch-navy-2 px-2 py-2.5 text-left font-bold text-white">Period</th>
                {[0, 1, 2, 3, 4, 5].map((d) => (
                  <th key={d} className="rounded-lg bg-klutch-navy-2 px-2 py-2.5 text-left font-bold text-white">
                    {WEEKDAYS[d]} <span className="font-medium text-white/75">{shortDay(addDays(monday, d)).split(" ").slice(1).join(" ")}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p}>
                  <td className="rounded-lg bg-elevated px-2 py-2 align-top font-bold text-content">
                    P{p}
                    <span className="block text-[12px] font-medium text-muted">
                      {PERIODS[p].start}–{PERIODS[p].end}
                    </span>
                  </td>
                  {[1, 2, 3, 4, 5, 6].map((wd) => {
                    const daySlots = slots.filter((s) => s.weekday === wd && s.period === p);
                    const date = addDays(monday, wd - 1);
                    return (
                      <td key={wd} className="rounded-lg border border-line/70 px-1.5 py-1.5 align-top">
                        <div className="space-y-1.5">
                          {daySlots.map((slot) => {
                            const s = inWeek.find((x) => x.slotId === slot.id && x.date === date);
                            const sport = s?.sport ?? sportFor(slot.groupLabel, block);
                            return (
                              <button
                                key={slot.id}
                                disabled={!s}
                                onClick={() => s && setRecord(s)}
                                className="block w-full rounded-lg border-l-4 bg-surface px-2 py-1.5 text-left shadow-card transition-colors hover:bg-[#F3F7FF] disabled:cursor-default disabled:opacity-60"
                                style={{ borderLeftColor: sport ? SPORT_HEX[sport] : "#A3ADBF" }}
                                title={s ? `${slot.groupLabel}, ${sport ?? "sport to confirm"}, ${coachName(s.coachId)}` : "Not added for this week"}
                              >
                                <span className="flex items-center justify-between gap-1">
                                  <b className="text-content">{slot.groupLabel}</b>
                                  {s && s.status !== "Not reported" && (
                                    <Icon
                                      name={s.status === "Done" ? "check-circle" : "cancel"}
                                      size={15}
                                      className={s.status === "Done" ? "text-[#2E9B3B]" : s.status === "Postponed" ? "text-[#A65800]" : "text-[#C42828]"}
                                    />
                                  )}
                                </span>
                                <span className="block truncate text-[12px] text-muted">
                                  {sport ?? "Sport to confirm"}
                                  {s ? `, ${s.coachId ? coachName(s.coachId) : "no coach"}` : ""}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title="Coaches This Week"
          sub="Assigned by sport: each coach takes the classes playing their sport this block."
          right={
            <SecondaryButton icon="refresh" onClick={reassign}>
              Assign by sport
            </SecondaryButton>
          }
        >
          <ul className="divide-y divide-line">
            {load.map(({ coach, count, classes }) => (
              <li key={coach.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-extrabold text-content">
                    {coach.name} <span className="font-semibold text-muted">{coach.sport ?? "no sport set"}</span>
                  </span>
                  <span className="text-[14px] font-bold tabular-nums text-content">{count} sessions</span>
                </div>
                <div className="mt-1 text-[13px] text-muted">{classes.length ? classes.join(", ") : "No sessions this week"}</div>
              </li>
            ))}
          </ul>
          {inWeek.some((s) => !s.coachId) && (
            <Note>{inWeek.filter((s) => !s.coachId).length} sessions this week have no coach: no active coach has that sport on that date.</Note>
          )}
        </Panel>

        <Panel title="Add Later Weeks" sub={`Sessions are created from the timetable, each with its coach by sport. Loaded so far: weeks ${loadedWeeks[0] ?? "–"} to ${loadedWeeks[loadedWeeks.length - 1] ?? "–"}.`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From">
              <input type="date" value={from} min={PROGRAMME.startDate} max={PROGRAMME.endDate} onChange={(e) => setFrom(e.target.value)} className="k-field" />
            </Field>
            <Field label="To">
              <input type="date" value={to} min={PROGRAMME.startDate} max={PROGRAMME.endDate} onChange={(e) => setTo(e.target.value)} className="k-field" />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PrimaryButton icon="plus" onClick={add} disabled={adding}>
              {adding ? "Adding…" : "Add sessions"}
            </PrimaryButton>
            {result && (
              <span role="status" className="text-[14px] font-semibold text-content">
                {result}
              </span>
            )}
          </div>
          <Note>Safe to run again: sessions that already exist are skipped. Check the school calendar first, holidays included.</Note>
        </Panel>
      </div>

      {record && <RecordDialog session={record} onClose={() => setRecord(null)} />}
    </>
  );
}

// ---------------- Dialogs ----------------
function AddSessionDialog({ onClose }: { onClose: () => void }) {
  const { slots, coaches, addExtraSession, toast } = useStore();
  const groups = useMemo(() => [...new Set(slots.map((s) => s.groupLabel))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [slots]);
  const today = todayISO();
  const [date, setDate] = useState(today < PROGRAMME.startDate ? PROGRAMME.startDate : today > PROGRAMME.endDate ? PROGRAMME.endDate : today);
  const [period, setPeriod] = useState(1);
  const [group, setGroup] = useState(groups[0] ?? "");
  const week = teachingWeek(date);
  const planned = week ? sportFor(group, blockOf(week)) : null;
  const [sport, setSport] = useState<Sport | "">("");
  const chosenSport = sport || planned || "";
  const suggested = week && chosenSport ? coachBySport({ date, block: blockOf(week), sport: chosenSport, groupLabel: group, period }, [], coaches) : null;
  const [coachId, setCoachId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!week) return toast("Pick a date within the programme's 24 weeks.");
    if (!group.trim()) return toast("Pick the class.");
    if (!chosenSport) return toast("Pick the sport.");
    setSaving(true);
    const ok = await addExtraSession({ date, period, groupLabel: group.trim(), sport: chosenSport, coachId: coachId ?? suggested });
    setSaving(false);
    if (!ok) return;
    toast(`Extra session added for ${group} on ${shortDay(date)}`);
    onClose();
  }

  return (
    <Modal onClose={onClose} className="max-w-lg" label="Add a session">
      <ModalHeader title="Add a session" sub="An extra session outside the weekly timetable. It follows that week's lesson plan." onClose={onClose} />
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Date">
          <input type="date" value={date} min={PROGRAMME.startDate} max={PROGRAMME.endDate} onChange={(e) => setDate(e.target.value)} className="k-field" />
        </Field>
        <Field label="Period">
          <select value={period} onChange={(e) => setPeriod(Number(e.target.value))} className="k-field">
            {Object.entries(PERIODS).map(([p, t]) => (
              <option key={p} value={p}>
                P{p} ({t.start}–{t.end})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Class and section">
          <select value={group} onChange={(e) => setGroup(e.target.value)} className="k-field">
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </Field>
        <Field label="Sport" hint={planned ? `${planned} is planned for this class that week.` : undefined}>
          <select value={chosenSport} onChange={(e) => setSport(e.target.value as Sport)} className="k-field">
            {!chosenSport && <option value="">Pick a sport</option>}
            {SPORTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Coach">
            <select value={coachId ?? suggested ?? ""} onChange={(e) => setCoachId(e.target.value)} className="k-field">
              <option value="">No coach</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.sport ? ` (${c.sport})` : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon="plus" onClick={save} disabled={saving}>
          {saving ? "Adding…" : "Add session"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}

function SchoolClosedDialog({ onClose }: { onClose: () => void }) {
  const { sessions, updateSession, toast } = useStore();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const open = sessions.filter((s) => s.date === date && s.status === "Not reported");

  async function close() {
    setBusy(true);
    let done = 0;
    for (const s of open) {
      if (await updateSession(s.id, { status: "Cancelled", reason: "School closed or holiday" })) done += 1;
    }
    setBusy(false);
    toast(`${done} session${done === 1 ? "" : "s"} on ${shortDay(date)} marked cancelled, school closed`);
    onClose();
  }

  return (
    <Modal onClose={onClose} className="max-w-md" label="School closed">
      <ModalHeader title="School closed on a day" sub="Cancels that day's unrecorded sessions with the reason “School closed or holiday”." onClose={onClose} />
      <div className="space-y-4 px-6 py-5">
        <Field label="Date">
          <input type="date" value={date} min={PROGRAMME.startDate} max={PROGRAMME.endDate} onChange={(e) => setDate(e.target.value)} className="k-field" />
        </Field>
        {HOLIDAYS[date] && <p className="rounded-xl bg-[#FFF0DC] px-3 py-2 text-[14px] text-[#7A4100]">{HOLIDAYS[date]}</p>}
        <p className="text-[14.5px] text-content">
          {open.length ? (
            <>
              <b>{open.length}</b> unrecorded session{open.length === 1 ? "" : "s"} on {shortDay(date)} will be cancelled.
            </>
          ) : (
            "No unrecorded sessions on this day."
          )}
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon="calendar-x" onClick={close} disabled={busy || !open.length}>
          {busy ? "Saving…" : "Mark school closed"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}
