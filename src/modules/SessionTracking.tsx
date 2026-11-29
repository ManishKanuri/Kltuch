"use client";

// Session Tracking (deck page 12): the sessions register with delivery
// analytics beneath. Everyone can read it; admins open a session to record it.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deliveryRate } from "@/lib/analytics";
import { shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME, sectionOf, teachingWeek } from "@/lib/programme";
import type { Session } from "@/lib/types";
import { BUCKET_HEX, Donut, DonutKey, GroupedBars } from "@/components/charts";
import { Icon } from "@/components/icons";
import { RecordDialog, SessionDetails, SessionStatusPill, coachesLabel } from "@/components/session";
import {
  Card,
  Empty,
  FilterBar,
  FilterSelect,
  PageHeader,
  Pagination,
  Panel,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  SportLabel,
  Table,
  Td,
  Th,
  THead,
  Tr,
  usePaging,
} from "@/components/ui";
import {
  ALL,
  applyFilter,
  exportXlsx,
  sessionClass,
  sessionRows,
  sportSegments,
  statusLabel,
  useFilterOptions,
  useProgrammeNumbers,
  useSessionFilter,
  weeklyGroups,
  weeklySeries,
} from "./shared";

type SortKey = "date" | "class" | "sport" | "coach" | "status";

export default function SessionTracking() {
  const { role, sessions, coaches, coachName, currentCoachId } = useStore();
  const today = todayISO();
  const isAdmin = role === "admin";
  const thisWeek = teachingWeek(today);
  const startWeek = thisWeek && sessions.some((s) => s.teachingWeek === thisWeek) ? String(thisWeek) : ALL;
  const { filter, set, reset } = useSessionFilter({
    week: startWeek,
    coach: role === "coach" ? currentCoachId || ALL : ALL,
  });
  const options = useFilterOptions(sessions, coaches, filter.cls);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "date", desc: false });
  const [open, setOpen] = useState<Session | null>(null);

  const shown = useMemo(() => applyFilter(sessions, filter, today, coachName), [sessions, filter, today, coachName]);
  const sorted = useMemo(() => {
    const key = (s: Session): string => {
      switch (sort.key) {
        case "class":
          return `${sessionClass(s)} ${s.groupLabel}`;
        case "sport":
          return s.sport ?? "~";
        case "coach":
          return coachesLabel(s, coachName, "~");
        case "status":
          return statusLabel(s, today);
        default:
          return `${s.date} ${String(s.period ?? 99).padStart(2, "0")} ${String(s.grade ?? 99).padStart(2, "0")}${s.groupLabel}`;
      }
    };
    const list = [...shown].sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true }) || a.date.localeCompare(b.date));
    return sort.desc ? list.reverse() : list;
  }, [shown, sort, coachName, today]);
  const paging = usePaging(sorted, 10, JSON.stringify(filter) + sort.key + sort.desc);
  const { overall, weeks, sports } = useProgrammeNumbers(shown, today);
  const rate = deliveryRate(overall);
  const weeksWithDue = weeks.filter((w) => w.tally.due > 0);
  const perWeek = weeksWithDue.length ? (overall.Done / weeksWithDue.length).toFixed(1) : "0";

  const sortBy = (key: SortKey) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : false }));
  const SortTh = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <Th>
      <button onClick={() => sortBy(k)} className="inline-flex items-center gap-1.5" aria-label={`Sort by ${String(children).toLowerCase()}`}>
        {children}
        <Icon name="chevron-down" size={14} className={sort.key === k ? (sort.desc ? "" : "rotate-180") : "opacity-40"} />
      </button>
    </Th>
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="PROGRAMME OPERATIONS" title="Session Tracking" school />

      <FilterBar
        actions={
          <>
            <SecondaryButton icon="refresh" onClick={reset}>
              Reset
            </SecondaryButton>
            <PrimaryButton
              icon="download"
              onClick={() =>
                exportXlsx(`KLUTCH sessions ${today}.xlsx`, [{ sheet: "Sessions", rows: sessionRows(sorted, today, coachName, isAdmin) }])
              }
            >
              Export
            </PrimaryButton>
          </>
        }
      >
        <FilterSelect label="Week" value={filter.week} onChange={(v) => set("week", v)} options={options.weeks} width="w-52" />
        <label className="block w-44">
          <span className="mb-1.5 block text-[14px] font-bold text-content">Date</span>
          <input
            type="date"
            value={filter.date}
            min={PROGRAMME.startDate}
            max={PROGRAMME.endDate}
            onChange={(e) => set("date", e.target.value)}
            className="k-field"
          />
        </label>
        <FilterSelect label="Class" value={filter.cls} onChange={(v) => set("cls", v)} options={options.classes} width="w-36" />
        <FilterSelect label="Section" value={filter.section} onChange={(v) => set("section", v)} options={options.sections} width="w-36" />
        <FilterSelect label="Sport" value={filter.sport} onChange={(v) => set("sport", v)} options={options.sports} width="w-36" />
        <FilterSelect label="Coach" value={filter.coach} onChange={(v) => set("coach", v)} options={options.coaches} width="w-40" />
        <FilterSelect label="Status" value={filter.status} onChange={(v) => set("status", v)} options={options.statuses} width="w-40" />
      </FilterBar>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5">
          <div className="flex items-center gap-3">
            <h2 className="text-[1.375rem] font-extrabold text-content">Sessions Register</h2>
            <span className="rounded-full border border-line bg-elevated px-3 py-0.5 text-[14px] font-semibold text-content">
              {shown.length} records
            </span>
          </div>
          <SearchInput value={filter.q} onChange={(v) => set("q", v)} placeholder="Search by class, activity, coach…" label="Search sessions" />
        </div>
        <div className="px-5">
          <Table>
            <THead>
              <SortTh k="date">Date</SortTh>
              <SortTh k="class">Class</SortTh>
              <Th>Section</Th>
              <SortTh k="sport">Sport</SortTh>
              <Th>Drill / Focus</Th>
              <SortTh k="coach">Coach</SortTh>
              <Th align="center">Session done</Th>
              <SortTh k="status">Status</SortTh>
            </THead>
            <tbody>
              {paging.shown.map((s) => (
                <Tr key={s.id} onClick={() => setOpen(s)}>
                  <Td>
                    <span className="font-semibold">{shortDay(s.date)}</span>
                    <span className="block text-[12.5px] text-muted">P{s.period}</span>
                  </Td>
                  <Td className="font-bold">{sessionClass(s)}</Td>
                  <Td>{sectionOf(s.groupLabel)}</Td>
                  <Td>
                    <SportLabel sport={s.sport} />
                  </Td>
                  <Td className="max-w-[18rem] truncate">{s.activity ?? s.lesson ?? <span className="text-muted">Not recorded</span>}</Td>
                  <Td className={`font-semibold ${s.coachId || s.assistantCoachId ? "" : "text-muted"}`}>{coachesLabel(s, coachName)}</Td>
                  <Td align="center">
                    <DoneMark s={s} today={today} />
                  </Td>
                  <Td>
                    <SessionStatusPill s={s} today={today} />
                  </Td>
                </Tr>
              ))}
              {paging.total === 0 && <Empty cols={8}>No sessions match these filters.</Empty>}
            </tbody>
          </Table>
        </div>
        <Pagination {...paging} noun="records" onPage={paging.setPage} />
      </Card>

      <div className="grid gap-6 xl:grid-cols-[4fr_5fr_4fr]">
        <Panel title="Delivery Overview">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <Donut
              segments={[
                { label: "Completed", value: overall.Done, color: "#4CBB17" },
                { label: "Not completed", value: overall.due - overall.Done, color: "#E6ECF5" },
              ]}
              label={`${overall.Done} of ${overall.due} due sessions completed`}
              center={
                <>
                  <span className="text-[1.75rem] font-black leading-none tabular-nums text-content">{overall.Done}</span>
                  <span className="text-[1.125rem] font-bold leading-tight tabular-nums text-content">/ {overall.due}</span>
                  <span className="mt-0.5 text-[12.5px] font-semibold text-muted">sessions</span>
                </>
              }
            />
            <div className="w-full flex-1 divide-y divide-line">
              <Figure icon="check-circle" color="text-[#2E9B3B]" value={rate === null ? "—" : `${rate}%`} label="Delivery rate" />
              <Figure icon="calendar" color="text-[#2563EB]" value={perWeek} label="Avg. completed per week" />
            </div>
          </div>
        </Panel>
        <Panel title="Weekly Delivery Trend">
          <GroupedBars groups={weeklyGroups(weeks)} series={weeklySeries} height={170} yLabel="Sessions" tableHeading="Week" />
        </Panel>
        <Panel title="Sport-wise Sessions" sub="Completed sessions by sport.">
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
            <Donut
              size={156}
              segments={sportSegments(sports)}
              label={`Completed by sport: ${sports.map((s) => `${s.sport} ${s.tally.Done}`).join(", ")}`}
              center={
                <>
                  <span className="text-[1.75rem] font-black leading-none tabular-nums">{overall.Done}</span>
                  <span className="mt-0.5 text-[12.5px] font-semibold text-muted">sessions</span>
                </>
              }
            />
            <div className="w-full flex-1">
              <DonutKey segments={sportSegments(sports)} showZero />
            </div>
          </div>
        </Panel>
      </div>

      {open &&
        (isAdmin ? (
          <RecordDialog session={open} onClose={() => setOpen(null)} />
        ) : (
          <SessionDetails session={open} onClose={() => setOpen(null)} showRemarks={false} />
        ))}
    </div>
  );
}

function DoneMark({ s, today }: { s: Session; today: string }) {
  if (s.status === "Done")
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold">
        Yes <Icon name="check-circle" size={20} className="text-[#2E9B3B]" />
      </span>
    );
  if (s.status === "Not reported") return <span className="text-muted" aria-label={s.date < today ? "Not recorded" : "Upcoming"}>—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      No <Icon name="cancel" size={20} style={{ color: BUCKET_HEX.Missed }} />
    </span>
  );
}

function Figure({ icon, color, value, label }: { icon: "check-circle" | "calendar"; color: string; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon name={icon} size={30} className={color} />
      <div>
        <div className="text-[1.625rem] font-black leading-none tabular-nums text-content">{value}</div>
        <div className="mt-0.5 text-[13.5px] font-semibold text-muted">{label}</div>
      </div>
    </div>
  );
}
