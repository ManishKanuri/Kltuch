"use client";

// The curriculum: what each sport teaches in each week of a six-week block,
// and how far each class has got. Which class plays which sport comes from the
// session sheet. Read-only; the curriculum lives in programme.ts. Admins and
// coaches see it; the school doesn't.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { addDays, rangeLabel, todayISO } from "@/lib/dates";
import { CURRICULUM, PROGRAMME, blockOf, teachingWeek, weekStart } from "@/lib/programme";
import { SPORT_ICON, TAUGHT_SPORTS, type Session, type Sport } from "@/lib/types";
import { Icon } from "@/components/icons";
import { Empty, PageHeader, Panel, Pill, SPORT_HEX, SPORT_PILL, Table, Td, Th, THead, Tr } from "@/components/ui";
import { SportMix } from "./Insights";
import { byClass, sessionClass } from "./shared";

const listed = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items[0] ?? "");

/** "Classes 8, 9 and 10" for whole classes; a mixed group keeps its own name. */
const classesLabel = (labels: string[]) =>
  labels.every((l) => l.startsWith("Class ")) && labels.length > 1 ? `Classes ${listed(labels.map((l) => l.slice(6)))}` : listed(labels);

const blockDates = (block: number) => {
  const first = (block - 1) * PROGRAMME.weeksPerBlock + 1;
  return rangeLabel(weekStart(first), addDays(weekStart(first + PROGRAMME.weeksPerBlock - 1), 5));
};

export default function Curriculum() {
  const { sessions } = useStore();
  const today = todayISO();
  const nowWeek = teachingWeek(today);
  const nowBlock = nowWeek ? blockOf(nowWeek) : today < PROGRAMME.startDate ? 1 : 4;
  const [block, setBlock] = useState(nowBlock);

  return (
    <div className="space-y-6">
      <PageHeader icon="curriculum" title="Curriculum" sub="What each sport teaches in a six-week block, and how far every class has got." school />

      <div role="tablist" aria-label="Block" className="flex flex-wrap gap-2">
        {[1, 2, 3, 4].map((b) => (
          <button
            key={b}
            role="tab"
            aria-selected={block === b}
            onClick={() => setBlock(b)}
            className={`rounded-xl px-4 py-2.5 text-left text-[15px] font-bold transition-colors ${
              block === b ? "bg-klutch-blue text-white shadow-card" : "border border-line bg-surface text-content hover:border-klutch-blue"
            }`}
          >
            Block {b}
            <span className={`block text-[12.5px] font-semibold ${block === b ? "text-white/80" : "text-muted"}`}>
              {blockDates(b)}
              {b === nowBlock && nowWeek ? ", now" : ""}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {TAUGHT_SPORTS.map((sport) => (
          <SportPlan key={sport} sport={sport} block={block} nowWeek={nowWeek} sessions={sessions} today={today} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_3fr]">
        <Panel title="Sport Mix" sub="The programme's planned share of PET sessions by sport, and the sessions each has completed.">
          <SportMix sessions={sessions} />
        </Panel>
        <Panel title="This Block by Class" sub={`Block ${block}'s PET sessions in the session sheet, by class and sport.`}>
          <BlockByClass sessions={sessions.filter((s) => s.block === block)} />
        </Panel>
      </div>
    </div>
  );
}

function BlockByClass({ sessions }: { sessions: Session[] }) {
  const classes = [...new Set(sessions.map(sessionClass))].sort(byClass);
  const count = (cls: string, sport: Sport) => sessions.filter((s) => sessionClass(s) === cls && s.sport === sport).length;
  return (
    <Table>
      <THead>
        <Th>Class</Th>
        {TAUGHT_SPORTS.map((sport) => (
          <Th key={sport} align="center">
            {sport}
          </Th>
        ))}
        <Th align="center">Sessions</Th>
      </THead>
      <tbody>
        {classes.map((cls) => (
          <Tr key={cls}>
            <Td className="font-bold">{cls}</Td>
            {TAUGHT_SPORTS.map((sport) => {
              const n = count(cls, sport);
              return (
                <Td key={sport} align="center">
                  {n ? <Pill tone={SPORT_PILL[sport]}>{n}</Pill> : <span className="text-muted">—</span>}
                </Td>
              );
            })}
            <Td align="center" className="font-bold">
              {sessions.filter((s) => sessionClass(s) === cls).length}
            </Td>
          </Tr>
        ))}
        {classes.length === 0 && <Empty cols={TAUGHT_SPORTS.length + 2}>No sessions in the sheet for this block yet.</Empty>}
      </tbody>
    </Table>
  );
}

function SportPlan({ sport, block, nowWeek, sessions, today }: { sport: Sport; block: number; nowWeek: number | null; sessions: Session[]; today: string }) {
  const first = (block - 1) * PROGRAMME.weeksPerBlock + 1;
  const mine = useMemo(() => sessions.filter((s) => s.block === block && s.sport === sport), [sessions, block, sport]);
  const classes = [...new Set(mine.map(sessionClass))].sort(byClass);

  return (
    <Panel
      title={sport}
      right={<Icon name={SPORT_ICON[sport]} size={30} strokeWidth={1.7} style={{ color: SPORT_HEX[sport] }} />}
      sub={classes.length ? `${classesLabel(classes)} this block` : "Not in the session sheet for this block yet"}
    >
      <ol className="space-y-2">
        {CURRICULUM[sport].map((step, i) => {
          const week = first + i;
          const isNow = week === nowWeek;
          const due = mine.filter((s) => s.weekInBlock === i + 1 && s.date <= today);
          const done = due.filter((s) => s.status === "Done").length;
          return (
            <li
              key={i}
              className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 ${isNow ? "border-klutch-blue bg-[#F3F7FF]" : "border-line"}`}
            >
              <span className="w-14 shrink-0 text-[13px] font-bold text-muted">
                Week {i + 1}
                {isNow && <span className="block text-accent">Now</span>}
              </span>
              <span className="min-w-0 flex-1 text-[14.5px] text-content">
                <span className="mr-1.5 font-extrabold text-accent">{step.code}</span>
                {step.lesson}
                {step.drills && <span className="mt-0.5 block text-[13px] text-muted">Drills: {listed(step.drills)}</span>}
              </span>
              {due.length > 0 && (
                <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold tabular-nums text-content" title={`${done} of ${due.length} sessions completed`}>
                  <Icon name="check-circle" size={15} className="text-[#2E9B3B]" />
                  {done}/{due.length}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {classes.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-[14px] font-bold text-content">Progress by class</div>
          <ul className="space-y-2">
            {classes.map((c) => {
              const list = mine.filter((s) => sessionClass(s) === c);
              const due = list.filter((s) => s.date <= today);
              const done = due.filter((s) => s.status === "Done").length;
              const weeksDone = new Set(due.filter((s) => s.status === "Done").map((s) => s.weekInBlock)).size;
              return (
                <li key={c} className="flex items-center justify-between gap-2 text-[14px]">
                  <span className="font-semibold text-content">{c}</span>
                  <span className="text-muted">
                    {due.length ? (
                      <>
                        <b className="text-content">{done}</b> of {due.length} sessions, lessons for {weeksDone} of 6 weeks
                      </>
                    ) : (
                      `${list.length} sessions to come`
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Panel>
  );
}
