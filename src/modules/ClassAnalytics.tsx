"use client";

// Class Analytics (admin): delivery, sections and missed sessions for one
// class, or all classes side by side.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { deliveryRate, missedByReason, tallyBy } from "@/lib/analytics";
import { shortDay, todayISO } from "@/lib/dates";
import { sectionOf } from "@/lib/programme";
import { GroupedBars, HBars, StackedRows } from "@/components/charts";
import { Card, Empty, FilterBar, FilterSelect, PageHeader, Panel, SportPill, StatTile, Table, Td, Th, THead, TileRow, Tr } from "@/components/ui";
import { RatePill } from "./Dashboard";
import { ALL, byClass, sessionClass, useFilterOptions, useProgrammeNumbers, weeklyGroups, weeklySeries } from "./shared";

export default function ClassAnalytics() {
  const { sessions, coaches, coachName } = useStore();
  const today = todayISO();
  const [cls, setCls] = useState(ALL);
  const [week, setWeek] = useState(ALL);
  const options = useFilterOptions(sessions, coaches, cls);
  const shown = useMemo(
    () => sessions.filter((s) => (cls === ALL || sessionClass(s) === cls) && (week === ALL || String(s.teachingWeek) === week)),
    [sessions, cls, week]
  );
  const { overall, weeks, classes } = useProgrammeNumbers(shown, today);
  const rate = deliveryRate(overall);

  // One row per section (a slot in the timetable can be a pair such as 10J/10L).
  const sections = useMemo(() => {
    const groups = [...tallyBy(shown, today, (s) => s.groupLabel)];
    return groups
      .map(([group, t]) => {
        const list = shown.filter((s) => s.groupLabel === group);
        const last = list.filter((s) => s.status === "Done").sort((a, b) => b.date.localeCompare(a.date))[0];
        const current = list.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? list[list.length - 1];
        const counts = list.filter((s) => s.studentsPresent !== null);
        return {
          group,
          cls: sessionClass(list[0]),
          tally: t,
          sport: current?.sport ?? null,
          coach: current?.coachId ?? current?.assistantCoachId ?? null,
          last: last?.date ?? null,
          avgStudents: counts.length ? Math.round(counts.reduce((n, s) => n + (s.studentsPresent ?? 0), 0) / counts.length) : null,
        };
      })
      .sort((a, b) => byClass(a.cls, b.cls) || a.group.localeCompare(b.group, undefined, { numeric: true }));
  }, [shown, today]);

  const reasons = missedByReason(shown);

  return (
    <div className="space-y-6">
      <PageHeader icon="analytics" title="Class Analytics" sub="Delivery, sections and missed sessions for each class." school />

      <FilterBar>
        <FilterSelect label="Class" value={cls} onChange={setCls} options={options.classes} />
        <FilterSelect label="Week" value={week} onChange={setWeek} options={options.weeks} width="w-52" />
      </FilterBar>

      <TileRow cols={4}>
        <StatTile label="Sessions due" value={overall.due} sub={`${overall.Upcoming} still to come`} icon="calendar" tone="blue" />
        <StatTile label="Completed" value={overall.Done} extra={rate === null ? undefined : `(${rate}%)`} icon="check-circle" tone="green" />
        <StatTile label="Missed or postponed" value={overall.Missed + overall.Postponed} icon="calendar-x" tone="orange" />
        <StatTile label="Not recorded" value={overall["Not reported"]} sub="Past sessions with no record" icon="clock" tone="red" />
      </TileRow>

      <div className="grid gap-6 xl:grid-cols-2">
        {cls === ALL ? (
          <Panel title="Classes Compared" sub="Every class's sessions by what happened.">
            <StackedRows rows={classes} />
          </Panel>
        ) : (
          <Panel title="Weekly Delivery" sub={`${cls}: completed against due, by teaching week.`}>
            <GroupedBars groups={weeklyGroups(weeks)} series={weeklySeries} height={190} tableHeading="Week" />
          </Panel>
        )}
        <Panel title="Why Sessions Were Missed">
          <HBars
            rows={reasons.map((r) => ({ label: r.reason, sub: r.side === "Other" ? undefined : `${r.side} side`, value: r.count }))}
            color="linear-gradient(90deg,#FF8900,#FFB547)"
            empty="No missed or postponed sessions for this selection."
          />
        </Panel>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 pb-3 pt-5">
          <h2 className="text-[1.25rem] font-extrabold text-content">Sections</h2>
          <p className="text-[13.5px] text-muted">Sport and coach as of the next session. Students is the average recorded per completed session.</p>
        </div>
        <Table className="rounded-none">
          <THead>
            <Th>Section</Th>
            <Th>Class</Th>
            <Th>Sport now</Th>
            <Th>Coach now</Th>
            <Th align="center">Due</Th>
            <Th align="center">Completed</Th>
            <Th align="center">Delivery</Th>
            <Th align="center">Students</Th>
            <Th>Last completed</Th>
          </THead>
          <tbody>
            {sections.map((r) => {
              const t = r.tally;
              const rr = deliveryRate(t);
              return (
                <Tr key={r.group}>
                  <Td className="font-bold">{r.group}</Td>
                  <Td>
                    {r.cls} <span className="text-muted">{sectionOf(r.group)}</span>
                  </Td>
                  <Td>
                    <SportPill sport={r.sport} />
                  </Td>
                  <Td className={r.coach ? "" : "text-muted"}>{coachName(r.coach)}</Td>
                  <Td align="center">{t.due}</Td>
                  <Td align="center" className="font-bold">
                    {t.Done}
                  </Td>
                  <Td align="center">{rr === null ? <span className="text-muted">—</span> : <RatePill rate={rr} />}</Td>
                  <Td align="center">{r.avgStudents ?? <span className="text-muted">—</span>}</Td>
                  <Td>{r.last ? shortDay(r.last) : <span className="text-muted">None yet</span>}</Td>
                </Tr>
              );
            })}
            {sections.length === 0 && <Empty cols={9}>No sessions for this selection.</Empty>}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
