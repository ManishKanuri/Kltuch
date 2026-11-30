"use client";

// Session Management (deck pages 7, 13, 17), admin only: record and edit
// sessions in the register, add extra sessions, close a school day, and run
// the weekly timetable.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { tally } from "@/lib/analytics";
import { WEEKDAYS, addDays, shortDay, todayISO } from "@/lib/dates";
import {
  HOLIDAYS,
  PERIODS,
  PROGRAMME,
  sectionOf,
  teachingWeek,
  weekStart,
} from "@/lib/programme";
import { SPORTS, type Session, type SessionStatus, type Sport } from "@/lib/types";
import { Icon } from "@/components/icons";
import { CoachNames, RecordDialog, timeRange, useDrillSuggestions } from "@/components/session";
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
import { ALL, applyFilter, bySessionTime, exportXlsx, sessionClass, sessionRows, useFilterOptions, useSessionFilter, weekDates } from "./shared";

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
            ["timetable", "Week view"],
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

      {tab === "register" ? <Register /> : <WeekView />}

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
  { value: "Holiday", label: "Holiday" },
];

const STATUS_SELECT_TONE: Record<SessionStatus, string> = {
  Done: "border-[#BFE5C5] bg-[#E3F5E6] text-[#16733A]",
  Postponed: "border-[#FFD9A8] bg-[#FFF0DC] text-[#A65800]",
  Cancelled: "border-[#F8C4C4] bg-[#FDE8E8] text-[#C42828]",
  "Not Done": "border-[#F8C4C4] bg-[#FDE8E8] text-[#C42828]",
  "Not reported": "border-line bg-surface text-content",
  Holiday: "border-[#C9CFDB] bg-[#EEF1F6] text-[#34405A]",
};

function Register() {
  const { sessions, coaches, coachName, updateSession, toast } = useStore();
  const inactiveIds = useMemo(() => new Set(coaches.filter((c) => c.status !== "Active").map((c) => c.id)), [coaches]);
  const today = todayISO();
  const thisWeek = teachingWeek(today);
  const { filter, set, reset } = useSessionFilter({
    week: thisWeek && sessions.some((s) => s.teachingWeek === thisWeek) ? String(thisWeek) : ALL,
  });
  const options = useFilterOptions(sessions, coaches, filter.cls);
  const [record, setRecord] = useState<{ s: Session; status?: SessionStatus } | null>(null);

  const shown = useMemo(
    () => applyFilter(sessions, filter, today, coachName).sort(bySessionTime),
    [sessions, filter, today, coachName]
  );
  const paging = usePaging(shown, 10, JSON.stringify(filter));
  const t = tally(shown, today);
  const share = (n: number) => (t.due ? `(${((n / t.due) * 100).toFixed(1)}%)` : undefined);
  const missed = shown.filter((s) => s.status === "Cancelled" || s.status === "Not Done").length;

  async function changeStatus(s: Session, status: SessionStatus) {
    if (status === "Postponed" || status === "Cancelled" || status === "Not Done") return setRecord({ s, status });
    if (await updateSession(s.id, { status, ...(status === "Not reported" ? { actualDate: null, studentsPresent: null } : {}) })) {
      toast(`${s.groupLabel} on ${shortDay(s.date)} saved as ${status === "Done" ? "completed" : status === "Holiday" ? "a holiday" : "not recorded"}`);
    }
  }

  // A session that moves to another sport no longer follows its planned lesson.
  async function changeSport(s: Session, sport: Sport) {
    if (await updateSession(s.id, { sport, curriculumCode: null, lesson: null })) toast(`${s.groupLabel} on ${shortDay(s.date)} now ${sport}`);
  }

  async function changeCoach(s: Session, which: "coachId" | "assistantCoachId", coachId: string) {
    if (await updateSession(s.id, { [which]: coachId || null })) {
      toast(`${s.groupLabel} on ${shortDay(s.date)}: ${which === "coachId" ? "coach 1" : "coach 2"} ${coachId ? coachName(coachId) : "removed"}`);
    }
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
          <SearchInput value={filter.q} onChange={(v) => set("q", v)} placeholder="Search by class, activity, coach…" label="Search sessions" />
        </div>
        <div className="px-5">
          <Table>
            <THead>
              <Th className="hidden !px-2.5 2xl:table-cell">S. No.</Th>
              <Th className="!px-2.5">Date</Th>
              <Th className="!px-2.5">Class</Th>
              <Th className="!px-2.5">Section</Th>
              <Th className="!px-2.5">Sport</Th>
              <Th className="!px-2.5">Drill / Activity</Th>
              <Th className="!px-2.5">Coaches</Th>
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
                    {s.period && (
                      <span title={timeRange(s)} className="block text-[12px] font-medium text-muted">
                        P{s.period}
                      </span>
                    )}
                  </Td>
                  <Td className="!px-2.5 font-bold">{s.grade ?? sessionClass(s)}</Td>
                  <Td className="!px-2.5">{sectionOf(s.groupLabel)}</Td>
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
                  <Td className="max-w-[9.5rem] truncate !px-2.5" title={s.activity ?? s.lesson ?? undefined}>
                    {s.activity ? (
                      s.activity
                    ) : s.lesson ? (
                      <>
                        <b className="text-accent">{s.curriculumCode}</b> – {s.lesson}
                      </>
                    ) : (
                      <span className="text-muted">Not recorded</span>
                    )}
                  </Td>
                  <Td className="!px-2.5">
                    <div className="flex flex-col gap-1">
                      {(["coachId", "assistantCoachId"] as const).map((which) => (
                        <select
                          key={which}
                          value={s[which] ?? ""}
                          onChange={(e) => changeCoach(s, which, e.target.value)}
                          aria-label={`${which === "coachId" ? "Coach 1" : "Coach 2"} for ${s.groupLabel} on ${shortDay(s.date)}`}
                          className={`k-field h-8 w-32 text-[13.5px] ${inactiveIds.has(s[which] ?? "") ? "text-faint" : ""}`}
                        >
                          <option value="">{which === "coachId" ? "No coach" : "No coach 2"}</option>
                          {coaches.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.status === "Active" ? c.name : `${c.name} (inactive)`}
                            </option>
                          ))}
                        </select>
                      ))}
                    </div>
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
              {paging.total === 0 && <Empty cols={10}>No sessions match these filters.</Empty>}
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

// ---------------- Week view ----------------
// The week's sessions day by day, as the session sheet lists them (sessions
// from the sheet have no periods). New weeks come from the sheet.
function WeekView() {
  const { sessions, coaches, coachName } = useStore();
  const today = todayISO();
  const loadedWeeks = [...new Set(sessions.map((s) => s.teachingWeek))].sort((a, b) => a - b);
  const [week, setWeek] = useState(() => {
    const now = teachingWeek(today);
    return now && loadedWeeks.includes(now) ? now : (loadedWeeks[loadedWeeks.length - 1] ?? 1);
  });
  const [record, setRecord] = useState<Session | null>(null);
  const monday = weekStart(week);
  const inWeek = sessions.filter((s) => s.teachingWeek === week).sort(bySessionTime);

  // Each coach's sessions this week, leading or assisting.
  const load = coaches
    .filter((c) => c.status === "Active")
    .map((c) => {
      const lead = inWeek.filter((s) => s.coachId === c.id);
      const assist = inWeek.filter((s) => s.assistantCoachId === c.id);
      const classes = [...new Set([...lead, ...assist].map((s) => s.groupLabel))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return { coach: c, lead: lead.length, assist: assist.length, classes };
    })
    .filter((l) => l.lead + l.assist > 0 || inWeek.length === 0);

  const statusIcon = (s: Session) =>
    s.status === "Done" ? (
      <Icon name="check-circle" size={15} className="text-[#2E9B3B]" />
    ) : s.status === "Holiday" ? (
      <Icon name="calendar-x" size={15} className="text-[#5B6987]" />
    ) : s.status === "Postponed" ? (
      <Icon name="clock" size={15} className="text-[#A65800]" />
    ) : s.status !== "Not reported" ? (
      <Icon name="cancel" size={15} className="text-[#C42828]" />
    ) : null;

  return (
    <>
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[1.375rem] font-extrabold text-content">
              Week {week} <span className="font-semibold text-muted">({weekDates(week)})</span>
            </h2>
            <p className="text-[13.5px] text-muted">
              {inWeek.length} sessions{inWeek.some((s) => s.status === "Holiday") ? `, ${inWeek.filter((s) => s.status === "Holiday").length} on holidays` : ""}. Open a
              session to record it.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <IconButton icon="chevron-left" label="Previous week" onClick={() => setWeek((w) => Math.max(1, w - 1))} />
            <select value={week} onChange={(e) => setWeek(Number(e.target.value))} aria-label="Week" className="k-field w-56">
              {Array.from({ length: PROGRAMME.totalWeeks }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>
                  Week {w} ({weekDates(w)}){loadedWeeks.includes(w) ? "" : ", none yet"}
                </option>
              ))}
            </select>
            <IconButton icon="chevron-right" label="Next week" onClick={() => setWeek((w) => Math.min(PROGRAMME.totalWeeks, w + 1))} />
          </div>
        </div>

        {inWeek.length === 0 ? (
          <p className="rounded-xl bg-elevated px-4 py-6 text-center text-[15px] text-muted">
            No sessions in this week yet. Add them in the session sheet, or with Add session above.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((d) => {
              const date = addDays(monday, d);
              const list = inWeek.filter((s) => s.date === date);
              return (
                <section key={d} className={`rounded-xl border p-2 ${date === today ? "border-klutch-blue bg-[#F3F7FF]" : "border-line/70"}`}>
                  <h3 className="mb-2 px-1 text-[14px] font-bold text-content">
                    {WEEKDAYS[d]} <span className="font-medium text-muted">{shortDay(date).split(" ").slice(1).join(" ")}</span>
                    {HOLIDAYS[date] && <span className="block text-[12px] font-medium text-[#A65800]">{HOLIDAYS[date]}</span>}
                  </h3>
                  {list.length === 0 ? (
                    <p className="px-1 pb-1 text-[13px] text-muted">No sessions</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {list.map((s) => (
                        <li key={s.id}>
                          <button
                            onClick={() => setRecord(s)}
                            className="block w-full rounded-lg border-l-4 bg-surface px-2 py-1.5 text-left text-[13px] shadow-card transition-colors hover:bg-[#F3F7FF]"
                            style={{ borderLeftColor: s.sport ? SPORT_HEX[s.sport] : "#A3ADBF" }}
                          >
                            <span className="flex items-center justify-between gap-1">
                              <b className="text-[14px] text-content">
                                {s.groupLabel}
                                {s.period ? <span className="ml-1 font-semibold text-muted">P{s.period}</span> : null}
                              </b>
                              {statusIcon(s)}
                            </span>
                            <span className="block truncate text-muted">{s.sport ?? "Sport to confirm"}</span>
                            <span className="block truncate text-muted">
                              <CoachNames s={s} />
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Coaches This Week" sub="Sessions each coach leads (Coach 1) or assists (Coach 2).">
          <ul className="divide-y divide-line">
            {load.map(({ coach, lead, assist, classes }) => (
              <li key={coach.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15.5px] font-extrabold text-content">
                    {coach.name} <span className="font-semibold text-muted">{coach.sport ?? "no sport set"}</span>
                  </span>
                  <span className="text-[14px] font-bold tabular-nums text-content">
                    {lead} led{assist ? `, ${assist} assisted` : ""}
                  </span>
                </div>
                <div className="mt-1 text-[13px] text-muted">{classes.length ? classes.join(", ") : "No sessions this week"}</div>
              </li>
            ))}
          </ul>
          {inWeek.some((s) => !s.coachId && !s.assistantCoachId) && (
            <Note>{inWeek.filter((s) => !s.coachId && !s.assistantCoachId).length} sessions this week have no coach yet.</Note>
          )}
        </Panel>

        <Panel title="Adding Weeks" sub="The session sheet is the plan.">
          <p className="text-[14.5px] leading-relaxed text-content">
            New weeks come from the KLUTCH session sheet: add the rows there (date, class, section, sport and coaches) and they appear
            here within seconds. A session added here with Add session appears in the sheet too.
          </p>
        </Panel>
      </div>

      {record && <RecordDialog session={record} onClose={() => setRecord(null)} />}
    </>
  );
}

// ---------------- Dialogs ----------------
const SECTIONS = "ABCDEFGHIJKL".split("");

function AddSessionDialog({ onClose }: { onClose: () => void }) {
  const { coaches, addExtraSession, toast } = useStore();
  const today = todayISO();
  const [date, setDate] = useState(today < PROGRAMME.startDate ? PROGRAMME.startDate : today > PROGRAMME.endDate ? PROGRAMME.endDate : today);
  const [grade, setGrade] = useState<number>(8);
  const [section, setSection] = useState("A");
  const [sport, setSport] = useState<Sport | "">("");
  const [activity, setActivity] = useState("");
  const [period, setPeriod] = useState<number | null>(null);
  const [coachId, setCoachId] = useState("");
  const [assistantId, setAssistantId] = useState("");
  const [saving, setSaving] = useState(false);
  const drills = useDrillSuggestions(sport);
  const week = teachingWeek(date);
  const group = `${grade}${section}`;

  async function save() {
    if (!week) return toast("Pick a date within the programme's 24 weeks.");
    if (!sport) return toast("Pick the sport.");
    setSaving(true);
    const ok = await addExtraSession({
      date,
      period,
      groupLabel: group,
      sport,
      activity: activity.trim() || null,
      coachId: coachId || null,
      assistantCoachId: assistantId || null,
    });
    setSaving(false);
    if (!ok) return;
    toast(`Session added for ${group} on ${shortDay(date)}`);
    onClose();
  }

  const coachOptions = coaches
    .filter((c) => c.status === "Active")
    .map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
        {c.sport ? ` (${c.sport})` : ""}
      </option>
    ));

  return (
    <Modal onClose={onClose} className="max-w-lg" label="Add a session">
      <ModalHeader title="Add a session" sub="It also appears in the session sheet." onClose={onClose} />
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Date">
          <input type="date" value={date} min={PROGRAMME.startDate} max={PROGRAMME.endDate} onChange={(e) => setDate(e.target.value)} className="k-field" />
        </Field>
        <Field label="Period, if set">
          <select value={period ?? ""} onChange={(e) => setPeriod(e.target.value ? Number(e.target.value) : null)} className="k-field">
            <option value="">No set period</option>
            {Object.entries(PERIODS).map(([p, t]) => (
              <option key={p} value={p}>
                P{p} ({t.start}–{t.end})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Class">
          <select value={grade} onChange={(e) => setGrade(Number(e.target.value))} className="k-field">
            {[8, 9, 10, 11, 12].map((g) => (
              <option key={g} value={g}>
                Class {g}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Section">
          <select value={section} onChange={(e) => setSection(e.target.value)} className="k-field">
            {SECTIONS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Sport">
          <select value={sport} onChange={(e) => setSport(e.target.value as Sport)} className="k-field">
            {!sport && <option value="">Pick a sport</option>}
            {SPORTS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Drill or activity">
          <input
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            maxLength={80}
            placeholder={drills[0] ? `Optional, e.g. ${drills[0]}` : "Optional"}
            list="add-session-drills"
            className="k-field"
          />
          <datalist id="add-session-drills">
            {drills.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field label="Coach 1 (leads)">
          <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className="k-field">
            <option value="">No coach</option>
            {coachOptions}
          </select>
        </Field>
        <Field label="Coach 2 (assists)">
          <select value={assistantId} onChange={(e) => setAssistantId(e.target.value)} className="k-field">
            <option value="">No second coach</option>
            {coachOptions}
          </select>
        </Field>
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
      if (await updateSession(s.id, { status: "Holiday", reason: null })) done += 1;
    }
    setBusy(false);
    toast(`${done} session${done === 1 ? "" : "s"} on ${shortDay(date)} marked cancelled, school closed`);
    onClose();
  }

  return (
    <Modal onClose={onClose} className="max-w-md" label="School closed">
      <ModalHeader title="School closed on a day" sub="Marks that day's unrecorded sessions as a holiday. Holidays don't count as missed." onClose={onClose} />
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
