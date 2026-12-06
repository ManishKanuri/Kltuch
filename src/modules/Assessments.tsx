"use client";

// Fitness Assessment (admins and the school): the session sheet's Assessments
// tab, class by class, with what the model finds in it (src/lib/assessment-model.ts).
// Class averages only; the sheet holds no student's own time.

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import {
  GROUP_HEX,
  GROUP_LABEL,
  analyseAssessments,
  assessmentNames,
  gap,
  mmss,
  vsWords,
  type AssessmentAnalysis,
  type ClassStats,
  type GroupKey,
  type Insight,
  type SectionResult,
} from "@/lib/assessment-model";
import { Icon, type IconName } from "@/components/icons";
import { Legend } from "@/components/charts";
import { Card, Empty, FilterBar, FilterSelect, Note, PageHeader, Panel, Pill, StatTile, Table, Td, Th, THead, TileRow, Tr } from "@/components/ui";
import { ClassAverageChart, ClassSectionCharts, VsSchoolChart } from "./AssessmentCharts";
import { ALL } from "./shared";

const GROUPS: GroupKey[] = ["quicker", "middle", "slower"];
const GROUP_PILL = { quicker: "blue", middle: "grey", slower: "orange" } as const;
// Text on each group's dot, chosen for contrast with the fill.
const GROUP_INK: Record<GroupKey, string> = { quicker: "#FFFFFF", middle: "#141B2B", slower: "#2B1600" };

/** The analysis for one assessment (the one with the most sections timed unless chosen). */
export function useAssessment(chosen?: string, grade?: number | null): AssessmentAnalysis | null {
  const { assessments, sessions } = useStore();
  const today = todayISO();
  return useMemo(() => {
    const names = assessmentNames(assessments);
    const name = chosen && names.includes(chosen) ? chosen : names[0];
    if (!name) return null;
    const rows = grade ? assessments.filter((a) => a.grade === grade) : assessments;
    return analyseAssessments(rows, name, sessions, today);
  }, [assessments, sessions, today, chosen, grade]);
}

export default function Assessments() {
  const { assessments } = useStore();
  const names = useMemo(() => assessmentNames(assessments), [assessments]);
  const [name, setName] = useState<string>(ALL);
  const [cls, setCls] = useState<string>(ALL);
  const chosen = name === ALL ? undefined : name;
  // The model always runs on every class; the Class filter narrows what's listed.
  const a = useAssessment(chosen);
  const grade = cls === ALL ? null : Number(cls);

  if (!a) {
    return (
      <div className="space-y-6">
        <Header assessment={null} />
        <Card className="p-6 text-[15px] text-muted">
          No assessment results yet. They appear here once the session sheet&rsquo;s Assessments tab has times in it; the dashboard reads the sheet
          every minute.
        </Card>
      </div>
    );
  }

  const classes = grade ? a.classes.filter((c) => c.grade === grade) : a.classes;
  const sections = grade ? a.sections.filter((s) => s.grade === grade) : a.sections;
  const waiting = grade ? a.waiting.filter((w) => w.grade === grade) : a.waiting;
  const quickest = sections.reduce<SectionResult | null>((best, s) => (!best || s.seconds < best.seconds ? s : best), null);
  const shownClass = grade ? a.classes.find((c) => c.grade === grade) : null;

  return (
    <div className="space-y-6">
      <Header assessment={a.assessment} />

      <FilterBar>
        {names.length > 1 && (
          <FilterSelect
            label="Assessment"
            value={name}
            onChange={setName}
            options={[{ value: ALL, label: names[0] }, ...names.slice(1).map((n) => ({ value: n, label: n }))]}
            width="w-56"
          />
        )}
        <FilterSelect
          label="Class"
          value={cls}
          onChange={setCls}
          options={[{ value: ALL, label: "All classes" }, ...a.classes.map((c) => ({ value: String(c.grade), label: c.label }))]}
        />
      </FilterBar>

      <TileRow cols={4}>
        <StatTile
          label="Sections timed"
          value={sections.length}
          extra={`of ${sections.length + waiting.length}`}
          sub={waiting.length ? `${waiting.length} still to be timed` : "Every section timed"}
          icon="clipboard"
          tone="blue"
        />
        <StatTile label="Students timed" value={(shownClass ?? a).students} sub="Valid records in the sheet" icon="users" tone="green" />
        <StatTile
          label={shownClass ? `${shownClass.label} average` : "School average"}
          value={(shownClass ?? a).average === null ? "—" : mmss((shownClass ?? a).average!)}
          sub={shownClass ? (a.average === null ? undefined : `School average ${mmss(a.average)}`) : a.median === null ? undefined : `Median section ${mmss(a.median)}`}
          icon="clock"
          tone="orange"
        />
        <StatTile label="Quickest section" value={quickest?.label ?? "—"} sub={quickest ? `${mmss(quickest.seconds)} average` : "No times yet"} icon="medal" tone="purple" />
      </TileRow>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Average Time by Class" sub={`Each class's average ${a.assessment} time, weighted by the students timed. A shorter bar is quicker.`}>
          <ClassAverageChart classes={a.classes} schoolAverage={a.average} selected={grade} />
        </Panel>
        <Panel title="Each Class Against the School" sub="How many seconds quicker or slower each class's average is than the school average.">
          <VsSchoolChart classes={a.classes} schoolAverage={a.average} selected={grade} />
        </Panel>
      </div>

      <Panel
        title="Section Times, Class by Class"
        sub="Every section's average time, coloured by its fitness group. The dashed line is the class average; an empty slot is a section not timed yet."
      >
        <ClassSectionCharts classes={classes} />
      </Panel>

      <Panel title="Class-wise Statistics" sub="Averages are weighted by the students timed in each section. Lower is better.">
        <ClassTable classes={classes} />
      </Panel>

      {a.insights.length > 0 && (
        <Panel
          title="What the Model Finds"
          sub={`From every section timed so far (${a.sections.length}), so it doesn't change with the Class filter. It updates as the sheet does.`}
        >
          <InsightGrid insights={a.insights} />
        </Panel>
      )}

      <div className="grid gap-6 xl:grid-cols-[7fr_5fr]">
        <Panel title="Section Times by Class" sub="Each dot is a section's average time, coloured by its fitness group. The dark line marks the class average.">
          <SectionStrip classes={classes} all={a.sections} />
        </Panel>
        <Panel title="Fitness Groups" sub="k-means clustering puts sections with similar times together, so the gaps in the times set the groups.">
          <GroupCards analysis={a} grade={grade} />
        </Panel>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 pb-3 pt-5">
          <h2 className="text-[1.25rem] font-extrabold text-content">Every Section</h2>
          <p className="text-[13.5px] text-muted">Quickest first. Notes are how the timings were read, from the sheet.</p>
        </div>
        <SectionTable sections={sections} waiting={waiting} />
      </Card>

      <HowItWorks />
    </div>
  );
}

function Header({ assessment }: { assessment: string | null }) {
  return (
    <PageHeader
      icon="assessment"
      title="Fitness Assessment"
      sub={assessment ? `${assessment}: each class section's average time, from the session sheet.` : "Class fitness results, from the session sheet."}
      school
    />
  );
}

// ---------------- Class table ----------------

function GroupBar({ groups, total }: { groups: Record<GroupKey, number>; total: number }) {
  if (!total) return <span className="text-muted">—</span>;
  const label = GROUPS.filter((g) => groups[g]).map((g) => `${groups[g]} ${GROUP_LABEL[g].toLowerCase()}`).join(", ");
  return (
    <div className="flex items-center gap-2.5" role="img" aria-label={label}>
      <div className="flex h-3 w-28 gap-[2px] overflow-hidden rounded-full">
        {GROUPS.filter((g) => groups[g]).map((g) => (
          <span key={g} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(groups[g] / total) * 100}%`, background: GROUP_HEX[g] }} />
        ))}
      </div>
      <span className="text-[13px] font-semibold tabular-nums text-muted">{GROUPS.map((g) => groups[g]).join(" / ")}</span>
    </div>
  );
}

export function ClassTable({ classes, compact = false }: { classes: ClassStats[]; compact?: boolean }) {
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full text-[15px] tabular-nums">
        <thead>
          <tr className="bg-elevated text-left text-[14px] text-content">
            <th className="rounded-l-lg px-3 py-2 font-bold">Class</th>
            <th className="px-3 py-2 font-bold">Sections timed</th>
            {!compact && <th className="px-3 py-2 text-right font-bold">Students</th>}
            <th className="px-3 py-2 text-right font-bold">Average</th>
            {!compact && <th className="px-3 py-2 text-right font-bold">Median</th>}
            <th className="px-3 py-2 font-bold">Quickest</th>
            <th className={`px-3 py-2 font-bold ${compact ? "rounded-r-lg" : ""}`}>Slowest</th>
            {!compact && <th className="px-3 py-2 text-right font-bold">Range</th>}
            {!compact && <th className="rounded-r-lg px-3 py-2 font-bold">Groups (quicker / middle / slower)</th>}
          </tr>
        </thead>
        <tbody>
          {classes.map((c) => {
            const none = c.timed.length === 0;
            return (
              <tr key={c.grade} className="border-b border-line/70 last:border-b-0">
                <td className="whitespace-nowrap px-3 py-2.5 font-extrabold text-content">{c.label}</td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <span className="font-bold">{c.timed.length}</span> <span className="text-muted">of {c.sections}</span>
                </td>
                {!compact && <td className="px-3 py-2.5 text-right">{none ? <span className="text-muted">—</span> : c.students}</td>}
                <td className="px-3 py-2.5 text-right text-[17px] font-black">{c.average === null ? <span className="text-[15px] font-normal text-muted">Not timed yet</span> : mmss(c.average)}</td>
                {!compact && <td className="px-3 py-2.5 text-right">{c.median === null ? <span className="text-muted">—</span> : mmss(c.median)}</td>}
                <td className="whitespace-nowrap px-3 py-2.5">{c.quickest ? <SectionTime s={c.quickest} /> : <span className="text-muted">—</span>}</td>
                <td className="whitespace-nowrap px-3 py-2.5">{c.slowest && c.timed.length > 1 ? <SectionTime s={c.slowest} /> : <span className="text-muted">—</span>}</td>
                {!compact && (
                  <td className="px-3 py-2.5 text-right">{c.quickest && c.slowest && c.timed.length > 1 ? gap(c.slowest.seconds - c.quickest.seconds) : <span className="text-muted">—</span>}</td>
                )}
                {!compact && (
                  <td className="px-3 py-2.5">
                    <GroupBar groups={c.groups} total={c.timed.length} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SectionTime({ s }: { s: SectionResult }) {
  return (
    <span>
      <span className="font-bold text-content">{s.label}</span> <span className="text-muted">{mmss(s.seconds)}</span>
    </span>
  );
}

// ---------------- Insights ----------------

const TONE: Record<Insight["tone"], { icon: IconName; edge: string; ink: string }> = {
  attention: { icon: "flame", edge: "border-l-[#F28500]", ink: "text-[#C26A00]" },
  good: { icon: "medal", edge: "border-l-[#0A4FD0]", ink: "text-[#0A4FD0]" },
  info: { icon: "sparkle", edge: "border-l-[#8C97AB]", ink: "text-[#4B5873]" },
};

export function InsightGrid({ insights, columns = 3 }: { insights: Insight[]; columns?: 1 | 2 | 3 }) {
  return (
    <ul className={`grid gap-3 ${columns === 1 ? "" : "md:grid-cols-2"} ${columns === 3 ? "2xl:grid-cols-3" : ""}`}>
      {insights.map((i) => {
        const t = TONE[i.tone];
        return (
          <li key={i.key} className={`rounded-xl border border-l-4 border-line ${t.edge} bg-elevated/50 px-4 py-3.5`}>
            <div className="flex items-start gap-2.5">
              <Icon name={t.icon} size={19} strokeWidth={2} className={`mt-0.5 shrink-0 ${t.ink}`} />
              <div className="min-w-0">
                <h3 className="text-[15.5px] font-extrabold leading-snug text-content">{i.title}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-content/85">{i.body}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------- Strip chart ----------------

/** The element's width as it resizes; `shown` re-attaches once the element renders. */
function useWidth<T extends HTMLElement>(shown: boolean) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    if (!shown || !ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [shown]);
  return { ref, width };
}

const DOT = 22;

/** One row per class on a shared time axis; quicker to the left. */
function SectionStrip({ classes, all }: { classes: ClassStats[]; all: SectionResult[] }) {
  const { ref, width } = useWidth<HTMLDivElement>(all.length > 0);
  const [hover, setHover] = useState<SectionResult | null>(null);
  if (!all.length) return <p className="text-[14px] text-muted">No times yet.</p>;

  // One scale for every class (from all sections), in 15-second steps.
  const lo = Math.floor((Math.min(...all.map((s) => s.seconds)) - 5) / 15) * 15;
  const hi = Math.ceil((Math.max(...all.map((s) => s.seconds)) + 5) / 15) * 15;
  const step = hi - lo > 150 ? 30 : 15;
  const ticks = Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const x = (seconds: number) => ((seconds - lo) / (hi - lo)) * 100;
  // Dots closer than a dot's width go on the next lane up. The plot is the
  // width less the class labels (5.5rem) and the gap beside them.
  const minGap = ((DOT + 2) / Math.max(200, width - 100)) * (hi - lo);
  const lanesFor = (list: SectionResult[]) => {
    const lastIn: number[] = [];
    return [...list]
      .sort((p, q) => p.seconds - q.seconds)
      .map((s) => {
        let lane = lastIn.findIndex((last) => s.seconds - last >= minGap);
        if (lane < 0) lane = lastIn.length;
        lastIn[lane] = s.seconds;
        return { s, lane };
      });
  };
  const classAvg = new Map(classes.map((c) => [c.grade, c.average]));

  return (
    <div ref={ref}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Legend items={GROUPS.map((g) => ({ label: GROUP_LABEL[g], color: GROUP_HEX[g] }))} />
      </div>
      <div aria-live="polite" className="mb-2 min-h-[22px] text-[13px] text-muted">
        {hover ? (
          <>
            <span className="font-bold text-content">{hover.label}</span> averaged <span className="font-bold tabular-nums text-content">{mmss(hover.seconds)}</span>
            {hover.students !== null && <> with {hover.students} students</>}
            {hover.group && <>, {GROUP_LABEL[hover.group].toLowerCase()}</>}
            {classAvg.get(hover.grade) != null && <>, {vsWords(hover.vsClass)} than the Class {hover.grade} average</>}
          </>
        ) : (
          "Hover or tap a dot for the section's numbers."
        )}
      </div>
      <div className="grid grid-cols-[5.5rem_1fr] gap-x-3">
        {classes.map((c) => {
          const placed = lanesFor(c.timed);
          const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));
          const height = 18 + lanes * (DOT + 4);
          return (
            <div key={c.grade} className="col-span-2 grid grid-cols-subgrid border-b border-line/70 last:border-b-0">
              <div className="flex flex-col justify-center py-2">
                <span className="text-[14.5px] font-extrabold text-content">{c.label}</span>
                <span className="text-[12px] text-muted">{c.average === null ? "Not timed yet" : `avg ${mmss(c.average)}`}</span>
              </div>
              <div className="relative" style={{ height }}>
                {ticks.map((t) => (
                  <span key={t} className="absolute inset-y-0 border-l border-dashed border-line" style={{ left: `${x(t)}%` }} />
                ))}
                {c.timed.length === 0 && <span className="absolute inset-0 flex items-center pl-2 text-[13px] text-muted">No sections timed yet</span>}
                {c.average !== null && (
                  <span
                    aria-hidden
                    className="absolute inset-y-1 w-[3px] -translate-x-1/2 rounded-full bg-klutch-navy-2"
                    style={{ left: `${x(c.average)}%` }}
                    title={`${c.label} average ${mmss(c.average)}`}
                  />
                )}
                {placed.map(({ s, lane }) => (
                  <button
                    key={s.label}
                    type="button"
                    onMouseEnter={() => setHover(s)}
                    onMouseLeave={() => setHover((h) => (h === s ? null : h))}
                    onFocus={() => setHover(s)}
                    onBlur={() => setHover((h) => (h === s ? null : h))}
                    aria-label={`${s.label}: ${mmss(s.seconds)}${s.group ? `, ${GROUP_LABEL[s.group]}` : ""}`}
                    className={`absolute flex -translate-x-1/2 items-center justify-center rounded-full text-[11px] font-extrabold ring-2 ring-surface transition-transform focus-visible:outline-none focus-visible:ring-klutch-blue ${
                      hover === s ? "z-10 scale-125" : ""
                    }`}
                    style={{
                      left: `${x(s.seconds)}%`,
                      bottom: 9 + lane * (DOT + 4),
                      width: DOT,
                      height: DOT,
                      background: s.group ? GROUP_HEX[s.group] : "#8C97AB",
                      color: s.group ? GROUP_INK[s.group] : "#141B2B",
                    }}
                  >
                    {s.section}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <div />
        <div className="relative mt-1 h-5 text-[12px] tabular-nums text-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${x(t)}%` }}>
              {mmss(t)}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-2 text-right text-[12px] text-muted">Average time (min:s), quicker to the left</p>
    </div>
  );
}

// ---------------- Groups ----------------

function GroupCards({ analysis, grade }: { analysis: AssessmentAnalysis; grade: number | null }) {
  if (!analysis.groups.length)
    return <p className="text-[14px] text-muted">The model groups sections once at least six have been timed; {analysis.sections.length} so far.</p>;
  return (
    <ul className="space-y-3">
      {analysis.groups.map((g) => {
        const members = [...g.members].filter((m) => !grade || m.grade === grade).sort((p, q) => p.seconds - q.seconds);
        return (
          <li key={g.key} className="rounded-xl border border-line px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="flex items-center gap-2 text-[15.5px] font-extrabold text-content">
                <span aria-hidden className="h-3.5 w-3.5 rounded-[4px]" style={{ background: GROUP_HEX[g.key] }} />
                {GROUP_LABEL[g.key]}
              </span>
              <span className="text-[13.5px] text-muted">
                <span className="text-[19px] font-black tabular-nums text-content">{mmss(g.centre)}</span> average, {mmss(g.min)} to {mmss(g.max)}
              </span>
            </div>
            <p className="mt-0.5 text-[13px] text-muted">
              {g.members.length} section{g.members.length === 1 ? "" : "s"}
              {grade ? `, ${members.length} in Class ${grade}` : ""}
            </p>
            {members.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {members.map((m) => (
                  <span key={m.label} className="rounded-lg bg-elevated px-2 py-1 text-[13px] tabular-nums">
                    <span className="font-bold text-content">{m.label}</span> <span className="text-muted">{mmss(m.seconds)}</span>
                  </span>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------------- Every section ----------------

function waitingByNote(waiting: AssessmentAnalysis["waiting"]) {
  const groups = new Map<string, AssessmentAnalysis["waiting"]>();
  for (const w of waiting) groups.set(w.remarks ?? "", [...(groups.get(w.remarks ?? "") ?? []), w]);
  return groups;
}

function SectionTable({ sections, waiting }: { sections: SectionResult[]; waiting: AssessmentAnalysis["waiting"] }) {
  const sorted = [...sections].sort((p, q) => p.seconds - q.seconds);
  return (
    <Table className="rounded-none">
      <THead>
        <Th>Section</Th>
        <Th align="right">Average time</Th>
        <Th align="right">Students</Th>
        <Th>Fitness group</Th>
        <Th>Against class average</Th>
        <Th align="center">PET sessions done</Th>
        <Th>Notes</Th>
      </THead>
      <tbody>
        {sorted.map((s) => (
          <Tr key={s.label}>
            <Td className="font-bold">{s.label}</Td>
            <Td align="right" className="text-[16px] font-black">
              {mmss(s.seconds)}
            </Td>
            <Td align="right">
              {s.students ?? <span className="text-muted">—</span>}
              {s.students !== null && s.students < 15 && <span className="ml-1.5 text-[12px] text-muted">few</span>}
            </Td>
            <Td>{s.group ? <Pill tone={GROUP_PILL[s.group]}>{GROUP_LABEL[s.group]}</Pill> : <span className="text-muted">—</span>}</Td>
            <Td className={Math.round(s.vsClass) < 0 ? "font-semibold text-[#0A4FD0]" : Math.round(s.vsClass) > 0 ? "font-semibold text-[#B35F00]" : "text-muted"}>
              {vsWords(s.vsClass)}
            </Td>
            <Td align="center">{s.sessionsDone}</Td>
            <Td className="min-w-[16rem] whitespace-normal text-[13.5px] text-muted">{s.remarks ?? ""}</Td>
          </Tr>
        ))}
        {/* Sections not timed yet, one row per note so a shared note shows once. */}
        {[...waitingByNote(waiting)].map(([remark, list]) => (
          <tr key={remark} className="border-b border-line/80 bg-elevated/40 last:border-b-0">
            <td colSpan={7} className="px-5 py-3.5 text-[14px] text-content">
              <span className="font-bold">Not timed yet ({list.length}):</span> <span className="text-content/85">{list.map((w) => w.label).join(", ")}</span>
              {remark && <span className="mt-0.5 block text-[13px] text-muted">{remark}</span>}
            </td>
          </tr>
        ))}
        {sorted.length + waiting.length === 0 && <Empty cols={7}>No sections for this class.</Empty>}
      </tbody>
    </Table>
  );
}

function HowItWorks() {
  return (
    <Card className="px-5 py-4">
      <details>
        <summary className="cursor-pointer text-[15px] font-extrabold text-content">How the model works</summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-content/85">
          <li>
            <b>Fitness groups</b>: k-means clustering (three groups) on the sections&rsquo; average times. It places the group boundaries at the natural
            gaps in the times rather than at fixed cut-offs, and it re-runs whenever a time changes in the sheet.
          </li>
          <li>
            <b>Class-year trend</b>: a straight-line fit of section time against class, weighted by the students timed. It gives the change per class
            year, a 95% range for it, and how much of the difference between sections class year explains (R²).
          </li>
          <li>
            <b>Standouts</b>: each section&rsquo;s distance from the median time in median absolute deviations (a robust z-score). Two or more counts
            as standing out; one extreme section can&rsquo;t hide the others the way it would with an average.
          </li>
          <li>
            <b>PET sessions</b>: the correlation (r) between each section&rsquo;s completed PET sessions and its time, across all sections and within
            each class year. From −1 to 1; near 0 means no link.
          </li>
          <li>Averages for a class are weighted by the students timed in each section. Sections with fewer than 15 students timed are marked few.</li>
        </ul>
      </details>
      <Note>One timing is one section&rsquo;s average, so these are signals to follow up, not verdicts on a class.</Note>
    </Card>
  );
}
