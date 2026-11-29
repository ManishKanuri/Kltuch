"use client";

// Programme Overview (deck page 11), for admins and the school. Everything on
// it follows the filters at the top.

import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { deliveryRate, missedByReason, pct, tally } from "@/lib/analytics";
import { addDays, shortDay, todayISO } from "@/lib/dates";
import { attentionItems } from "@/lib/attention";
import { GRADES, PROGRAMME, ROTATION, blockOf, teachingWeek, weekStart } from "@/lib/programme";
import { SPORTS, type Sport } from "@/lib/types";
import { Donut, DonutKey, GroupedBars, HBars, PAIR_HEX } from "@/components/charts";
import { Icon } from "@/components/icons";
import {
  Avatar,
  Card,
  FilterBar,
  FilterSelect,
  HeroTile,
  LinkButton,
  Meter,
  PageHeader,
  Panel,
  Pill,
  SPORT_PILL,
  SportLabel,
  SportPill,
  TileRow,
} from "@/components/ui";
import { applyFilter, programmeWhere, sportSegments, takes, useFilterOptions, useProgrammeNumbers, useSessionFilter } from "./shared";

export default function Dashboard() {
  const { role, sessions, coaches, events, requests, coachName, setActive } = useStore();
  const today = todayISO();
  const isAdmin = role === "admin";
  const { filter, set } = useSessionFilter();
  const options = useFilterOptions(sessions, coaches, filter.cls);
  const shown = useMemo(() => applyFilter(sessions, filter, today, coachName), [sessions, filter, today, coachName]);
  const { overall, classes, sports } = useProgrammeNumbers(shown, today);
  const rate = deliveryRate(overall);
  const recorded = overall.due - overall["Not reported"];
  const activeCoaches = coaches.filter((c) => c.status === "Active");
  const pending = requests.filter((r) => r.status === "Pending").length;
  const attention = useMemo(
    () => (isAdmin ? attentionItems(sessions, today, coachName, pending) : []),
    [isAdmin, sessions, today, coachName, pending]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PROGRAMME INTELLIGENCE"
        title="Programme Overview"
        sub={PROGRAMME.displayName}
        actions={
          <div className="flex flex-wrap gap-2">
            <Chip icon="calendar">Programme: {PROGRAMME.periodLabel}</Chip>
            <Chip icon="clock">{programmeWhere(today)}</Chip>
          </div>
        }
      />

      <FilterBar>
        <FilterSelect label="Week" value={filter.week} onChange={(v) => set("week", v)} options={options.weeks} width="w-52" />
        <FilterSelect label="Class" value={filter.cls} onChange={(v) => set("cls", v)} options={options.classes} />
        <FilterSelect label="Sport" value={filter.sport} onChange={(v) => set("sport", v)} options={options.sports} />
        <FilterSelect label="Coach" value={filter.coach} onChange={(v) => set("coach", v)} options={options.coaches} />
      </FilterBar>

      <TileRow cols={5}>
        <HeroTile label="Recorded sessions" value={recorded} icon="calendar" tone="blue" />
        <HeroTile label="Completed sessions" value={overall.Done} icon="check-circle" tone="green" />
        <HeroTile label="Delivery rate" value={rate === null ? "—" : `${rate}%`} icon="analytics" tone="orange" />
        <HeroTile label="Sports delivered" value={sports.filter((s) => s.tally.Done > 0).length} icon="layers" tone="purple" />
        <HeroTile label="Active coaches" value={activeCoaches.length} icon="users" tone="blue" />
      </TileRow>

      {attention.length > 0 && (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <span className="flex items-center gap-2 text-[15px] font-extrabold text-content">
            <Icon name="bell" size={18} className="text-klutch-orange" /> Needs attention
          </span>
          {attention.map((a) => (
            <button
              key={a.key}
              onClick={() => setActive(a.go)}
              className="rounded-full border border-line bg-elevated px-3.5 py-1.5 text-left text-[13.5px] font-semibold text-content transition-colors hover:border-klutch-blue"
            >
              {a.title}
            </button>
          ))}
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[7fr_5fr]">
        <Panel title="Class Delivery Analysis" sub="Sessions completed per class, its share of all completed sessions, and completed out of due.">
          <ClassDelivery classes={classes} totalDone={overall.Done} />
        </Panel>
        <Panel title="Sport Distribution" sub="Completed sessions by sport.">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <Donut
              segments={sportSegments(sports)}
              label={`Completed sessions by sport: ${sports.map((s) => `${s.sport} ${s.tally.Done}`).join(", ")}`}
              center={
                <>
                  <span className="text-[2rem] font-black leading-none tabular-nums text-content">{overall.Done}</span>
                  <span className="mt-1 text-[13px] font-semibold text-muted">Sessions</span>
                </>
              }
            />
            <div className="w-full flex-1">
              <DonutKey segments={sportSegments(sports)} showZero />
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Class-wise Session Progress" sub="Completed against sessions due so far.">
          <GroupedBars
            groups={classes.map((c) => ({ label: c.label.replace(/^(Class|Mixed) /, ""), values: [c.tally.Done, c.tally.due] }))}
            series={[
              { label: "Completed", color: PAIR_HEX.done },
              { label: "Due so far", color: PAIR_HEX.planned },
            ]}
            height={180}
            tableHeading="Class"
          />
        </Panel>
        <Panel title="Coaching Team" right={isAdmin ? <LinkButton onClick={() => setActive("coach-info")}>All coaches</LinkButton> : undefined}>
          <CoachingTeam sessionsShown={shown} />
        </Panel>
        <Panel title="Curriculum Focus" sub={currentBlockLabel(today)}>
          <CurriculumFocus today={today} />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="This Week and Coming Up" sub="The PET timetable this week, and the next school events.">
          <ThisWeek today={today} />
          <UpcomingEvents today={today} events={events} />
        </Panel>
        <Panel title="Why Sessions Were Missed" sub="Missed and postponed sessions, by the reason recorded.">
          <MissedReasons sessionsShown={shown} />
        </Panel>
      </div>
    </div>
  );
}

function Chip({ icon, children }: { icon: "calendar" | "clock"; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-[15px] font-semibold text-content shadow-card">
      <Icon name={icon} size={18} />
      {children}
    </span>
  );
}

const CLASS_PILL = ["blue", "peach", "lime", "purple", "orange", "grey"] as const;

function ClassDelivery({ classes, totalDone }: { classes: { label: string; tally: ReturnType<typeof useProgrammeNumbers>["overall"] }[]; totalDone: number }) {
  if (!classes.length) return <p className="text-[14px] text-muted">No sessions match these filters.</p>;
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full text-[15px] tabular-nums">
        <thead>
          <tr className="bg-elevated text-left text-[14px] text-content">
            <th className="rounded-l-lg px-3 py-2 font-bold">Class</th>
            <th className="px-3 py-2 text-center font-bold">Completed</th>
            <th className="px-3 py-2 font-bold">Contribution</th>
            <th className="rounded-r-lg px-3 py-2 text-center font-bold">Delivery rate</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((c, i) => {
            const share = pct(c.tally.Done, totalDone);
            const rate = deliveryRate(c.tally);
            return (
              <tr key={c.label}>
                <td className="px-3 py-2.5">
                  <Pill tone={CLASS_PILL[i % CLASS_PILL.length]}>{c.label}</Pill>
                </td>
                <td className="px-3 py-2.5 text-center text-[17px] font-bold">{c.tally.Done}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="w-40 max-w-full">
                      <Meter value={share} color={["bg-[#1D6CF0]", "bg-[#FF8900]", "bg-[#4CBB17]", "bg-[#8B5CF6]", "bg-[#FFB547]", "bg-[#94A3B8]"][i % 6]} label={`${share}% of completed sessions`} />
                    </div>
                    <span className="font-bold">{share}%</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center">
                  {rate === null ? <span className="text-muted">Not due yet</span> : <RatePill rate={rate} />}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function RatePill({ rate }: { rate: number }) {
  return <Pill tone={rate >= 90 ? "green" : rate >= 70 ? "orange" : "red"}>{rate}%</Pill>;
}

function CoachingTeam({ sessionsShown }: { sessionsShown: ReturnType<typeof useStore>["sessions"] }) {
  const { coaches } = useStore();
  const today = todayISO();
  const active = coaches.filter((c) => c.status === "Active");
  if (!active.length) return <p className="text-[14px] text-muted">No coaches yet.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3">
      {active.map((c, i) => {
        const mine = sessionsShown.filter((s) => takes(s, c.id));
        const { Done: done, due } = tally(mine, today);
        return (
          <li key={c.id} className="flex flex-col items-center rounded-xl border border-line bg-elevated/60 px-3 py-4 text-center">
            <Avatar name={c.name} size={52} index={i} />
            <span className="mt-2 text-[16px] font-extrabold text-content">{c.name}</span>
            {c.sport && <span className="text-[13px] font-semibold text-muted">{c.sport}</span>}
            <span className="mt-2 rounded-full bg-[#E3EEFF] px-3 py-0.5 text-[13px] font-bold text-[#0050C8]">
              {done} of {due} sessions
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function currentBlockLabel(today: string) {
  const week = teachingWeek(today);
  const block = week ? blockOf(week) : today < PROGRAMME.startDate ? 1 : 4;
  const from = weekStart((block - 1) * PROGRAMME.weeksPerBlock + 1);
  const to = addDays(weekStart(block * PROGRAMME.weeksPerBlock), 5);
  return `Block ${block}, ${shortDay(from)} to ${shortDay(to)}`;
}

export function CurriculumFocus({ today }: { today: string }) {
  const week = teachingWeek(today);
  const block = week ? blockOf(week) : today < PROGRAMME.startDate ? 1 : 4;
  return (
    <div>
      <div className="mb-2 grid grid-cols-[8rem_1fr] rounded-lg bg-elevated px-3 py-2 text-[14px] font-bold text-content">
        <span>Sport</span>
        <span>Class allocation</span>
      </div>
      <ul className="divide-y divide-line">
        {SPORTS.map((sport) => {
          const grades = GRADES.filter((g) => ROTATION[block][g] === sport);
          return (
            <li key={sport} className="grid grid-cols-[8rem_1fr] items-center gap-2 px-3 py-3">
              <SportLabel sport={sport} />
              <div className="flex flex-wrap gap-2">
                {grades.map((g) => (
                  <Pill key={g} tone={SPORT_PILL[sport]}>
                    Class {g}
                  </Pill>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {block < 4 && (
        <p className="mt-3 text-[13px] text-muted">
          Next block: {SPORTS.map((s) => `${s} ${GRADES.filter((g) => ROTATION[block + 1][g] === s).join(", ")}`).join("; ")}.
        </p>
      )}
    </div>
  );
}

function ThisWeek({ today }: { today: string }) {
  const { sessions } = useStore();
  const week = teachingWeek(today) ?? 1;
  const monday = weekStart(week);
  const days = [0, 1, 2, 3, 4, 5].map((n) => addDays(monday, n));
  return (
    <ul className="mb-4 divide-y divide-line">
      {days.map((d) => {
        const list = sessions.filter((s) => s.date === d);
        const done = list.filter((s) => s.status === "Done").length;
        const sports = [...new Set(list.map((s) => s.sport).filter(Boolean))] as Sport[];
        return (
          <li key={d} className={`grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 py-2.5 ${d === today ? "rounded-lg bg-[#F3F7FF] px-2" : ""}`}>
            <span className="text-[14.5px] font-bold text-content">
              {shortDay(d)}
              {d === today && <span className="block text-[12px] font-semibold text-accent">Today</span>}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {list.length === 0 ? <span className="text-[14px] text-muted">No PET sessions</span> : sports.map((s) => <SportPill key={s} sport={s} />)}
            </span>
            <span className="text-right text-[14px] tabular-nums text-content">
              {list.length ? (
                d <= today ? (
                  <>
                    <b>{done}</b> of {list.length} done
                  </>
                ) : (
                  `${list.length} planned`
                )
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function UpcomingEvents({ today, events }: { today: string; events: ReturnType<typeof useStore>["events"] }) {
  const next = events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  return (
    <div className="rounded-xl bg-elevated p-3">
      <div className="mb-2 flex items-center gap-2 text-[14px] font-extrabold text-content">
        <Icon name="trophy" size={17} /> Coming up
      </div>
      {next.length === 0 ? (
        <p className="text-[13.5px] text-muted">No upcoming tournaments or events yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {next.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
              <span className="font-semibold text-content">
                {e.name}
                {e.classes && <span className="ml-2 font-normal text-muted">Classes {e.classes}</span>}
              </span>
              <span className="text-muted">{shortDay(e.date)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MissedReasons({ sessionsShown }: { sessionsShown: ReturnType<typeof useStore>["sessions"] }) {
  const reasons = missedByReason(sessionsShown);
  const sideTotal = (side: string) => reasons.filter((r) => r.side === side).reduce((n, r) => n + r.count, 0);
  return (
    <div>
      <div className="mb-5 grid grid-cols-3 gap-3">
        {(
          [
            ["School side", "School", "text-[#0050C8]"],
            ["KLUTCH side", "KLUTCH", "text-[#A65800]"],
            ["Other", "Other", "text-muted"],
          ] as const
        ).map(([label, side, color]) => (
          <div key={side} className="rounded-xl border border-line px-3 py-3 text-center">
            <div className={`text-[1.75rem] font-black leading-none tabular-nums ${color}`}>{sideTotal(side)}</div>
            <div className="mt-1 text-[13px] font-semibold text-muted">{label}</div>
          </div>
        ))}
      </div>
      <HBars
        rows={reasons.map((r) => ({ label: r.reason, sub: r.side === "Other" ? undefined : `${r.side} side`, value: r.count }))}
        color="linear-gradient(90deg,#FF8900,#FFB547)"
        empty="No missed or postponed sessions. Every recorded session went ahead."
      />
    </div>
  );
}

