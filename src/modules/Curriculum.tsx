"use client";

// The curriculum: what each class learns in each six-week block, and how far
// each class has got. Read-only for everyone; the plan lives in programme.ts.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { addDays, rangeLabel, todayISO } from "@/lib/dates";
import { CURRICULUM, GRADES, PROGRAMME, ROTATION, blockOf, teachingWeek, weekStart } from "@/lib/programme";
import { SPORTS, SPORT_ICON, type Session, type Sport } from "@/lib/types";
import { Icon } from "@/components/icons";
import { PageHeader, Panel, Pill, SPORT_HEX, SPORT_PILL, Table, Td, Th, THead, Tr } from "@/components/ui";
import { CurriculumFocus } from "./Dashboard";
import { sessionClass } from "./shared";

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
      <PageHeader icon="curriculum" title="Curriculum" sub="What each class learns in each six-week block, and how far every class has got." school />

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
        {SPORTS.map((sport) => (
          <SportPlan key={sport} sport={sport} block={block} nowWeek={nowWeek} sessions={sessions} today={today} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_3fr]">
        <Panel title="Curriculum Focus" sub="This block's sport for each class.">
          <CurriculumFocus today={today} />
        </Panel>
        <Panel title="Sports Rotation" sub="Each class plays one sport per block and moves on every six weeks.">
          <Table>
            <THead>
              <Th>Block</Th>
              {GRADES.map((g) => (
                <Th key={g}>Class {g}</Th>
              ))}
            </THead>
            <tbody>
              {[1, 2, 3, 4].map((b) => (
                <Tr key={b}>
                  <Td className={b === nowBlock ? "font-extrabold" : "font-semibold"}>
                    Block {b}
                    <span className="block text-[12px] font-medium text-muted">{blockDates(b)}</span>
                  </Td>
                  {GRADES.map((g) => (
                    <Td key={g}>
                      <Pill tone={SPORT_PILL[ROTATION[b][g]]}>{ROTATION[b][g]}</Pill>
                    </Td>
                  ))}
                </Tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      </div>
    </div>
  );
}

function SportPlan({ sport, block, nowWeek, sessions, today }: { sport: Sport; block: number; nowWeek: number | null; sessions: Session[]; today: string }) {
  const grades = GRADES.filter((g) => ROTATION[block][g] === sport);
  const first = (block - 1) * PROGRAMME.weeksPerBlock + 1;
  const mine = useMemo(() => sessions.filter((s) => s.block === block && s.sport === sport), [sessions, block, sport]);
  const classes = [...new Set(mine.map(sessionClass))].sort();

  return (
    <Panel title={sport} right={<Icon name={SPORT_ICON[sport]} size={30} strokeWidth={1.7} style={{ color: SPORT_HEX[sport] }} />} sub={grades.length ? `Classes ${grades.join(" and ")} this block` : "No classes this block"}>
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
