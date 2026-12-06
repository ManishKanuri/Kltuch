"use client";

// Charts for the Fitness assessment page: each class's average time, each
// class against the school average, and one chart per class of its sections.
// Times are bars from zero (lower is quicker), labelled in min:s, with a
// readout for the hovered bar and a table view.

import { useState } from "react";
import { GROUP_HEX, GROUP_LABEL, gap, mmss, vsWords, type ClassStats, type GroupKey, type SectionResult } from "@/lib/assessment-model";
import { Legend } from "@/components/charts";

const GROUPS: GroupKey[] = ["quicker", "middle", "slower"];
const CLASS_HEX = "#12306A"; // klutch navy-3: one series, the class averages
const AVERAGE_HEX = "#0B2550";

/** A scale in whole minutes, to just above the longest time. */
const minuteScale = (times: number[]) => Math.max(60, Math.ceil(Math.max(0, ...times) / 60) * 60);

function ViewToggle({ table, onChange }: { table: boolean; onChange: (table: boolean) => void }) {
  return (
    <button onClick={() => onChange(!table)} className="text-[13px] font-bold text-accent underline-offset-2 hover:underline">
      {table ? "Show as chart" : "Show as table"}
    </button>
  );
}

interface TimeBar {
  key: string;
  label: string;
  sub?: string;
  seconds: number | null; // null: not timed yet (an empty slot)
  color: string;
  faded?: boolean;
  detail: string; // the readout when hovered
}

/**
 * Vertical bars of times from zero, on whole-minute gridlines, with an
 * optional dashed average line (named in the legend, so it never covers a
 * value). `top` sets the scale, so charts side by side can share one.
 */
function TimeColumns({
  bars,
  reference,
  top,
  height = 190,
  tableHeading,
  legend,
}: {
  bars: TimeBar[];
  reference?: number;
  top?: number;
  height?: number;
  tableHeading: string;
  legend?: { label: string; color: string }[];
}) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const timed = bars.filter((b) => b.seconds !== null).map((b) => b.seconds!);
  const max = top ?? minuteScale([...timed, reference ?? 0]);
  const ticks = Array.from({ length: max / 60 + 1 }, (_, i) => i * 60);
  const barW = bars.length > 12 ? 18 : bars.length > 7 ? 26 : bars.length > 4 ? 36 : 48;
  const TOP = 24;
  const y = (s: number) => (s / max) * height;
  const focus = hover !== null ? bars[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {legend ? <Legend items={legend} /> : <span />}
        <ViewToggle table={table} onChange={setTable} />
      </div>
      {table ? (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-2 pr-3 font-semibold">{tableHeading}</th>
                <th className="px-2 py-2 text-right font-semibold">Average time</th>
                <th className="py-2 pl-3 font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody>
              {bars.map((b) => (
                <tr key={b.key} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 font-semibold text-content">{b.label}</td>
                  <td className="px-2 py-1.5 text-right font-bold">{b.seconds === null ? <span className="font-normal text-muted">Not timed yet</span> : mmss(b.seconds)}</td>
                  <td className="py-1.5 pl-3 text-muted">{b.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div aria-live="polite" className="mb-2 min-h-[22px] text-[13px] text-muted">
            {focus ? <span className="text-content">{focus.detail}</span> : "Hover or tap a bar for its numbers."}
          </div>
          <div className="flex gap-2">
            <div className="relative w-9 shrink-0 text-[12px] tabular-nums text-muted" style={{ height, marginTop: TOP }}>
              {ticks.map((t) => (
                <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: height - y(t) }}>
                  {mmss(t)}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              {ticks.map((t) => (
                <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-[#B8C2D3]" : "border-line/80"}`} style={{ top: TOP + height - y(t) }} />
              ))}
              {reference !== undefined && (
                // Behind the bars and their labels (it comes first), so a value never sits under it.
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed"
                  style={{ top: TOP + height - y(reference), borderColor: AVERAGE_HEX }}
                />
              )}
              <div className="scrollbar-thin relative overflow-x-auto">
                <div className="flex min-w-max items-end justify-around gap-[2px]" style={{ height: TOP + height + 40 }}>
                  {bars.map((b, i) => (
                    <button
                      key={b.key}
                      type="button"
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover((h) => (h === i ? null : h))}
                      aria-label={b.detail}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md px-0.5 outline-none focus-visible:ring-2 focus-visible:ring-klutch-blue"
                    >
                      <div
                        className={`flex flex-col items-center justify-end transition-opacity ${(hover !== null && hover !== i) || b.faded ? "opacity-40" : ""}`}
                        style={{ width: barW }}
                      >
                        {b.seconds === null ? (
                          <>
                            <span className="mb-1 text-[11px] font-semibold text-muted">—</span>
                            <div className="h-3 w-full rounded-t-[4px] border border-b-0 border-dashed border-[#B8C2D3]" />
                          </>
                        ) : (
                          <>
                            <span className="relative mb-0.5 whitespace-nowrap rounded bg-surface px-0.5 text-[12px] font-bold tabular-nums text-content">
                              {mmss(b.seconds)}
                            </span>
                            <div className="w-full rounded-t-[4px]" style={{ height: Math.max(2, y(b.seconds)), background: b.color }} />
                          </>
                        )}
                      </div>
                      <span className="mt-2 h-[30px] whitespace-nowrap text-center text-[13px] font-bold leading-tight text-content">
                        {b.label}
                        {b.sub && <span className="block text-[11px] font-medium text-muted">{b.sub}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** One bar per class: its average time (weighted by students timed), against the school average. */
export function ClassAverageChart({ classes, schoolAverage, selected }: { classes: ClassStats[]; schoolAverage: number | null; selected: number | null }) {
  return (
    <TimeColumns
      tableHeading="Class"
      height={200}
      reference={schoolAverage ?? undefined}
      legend={schoolAverage === null ? undefined : [{ label: `School average ${mmss(schoolAverage)} (dashed line)`, color: AVERAGE_HEX }]}
      bars={classes.map((c) => ({
        key: String(c.grade),
        label: c.label,
        sub: `${c.timed.length} of ${c.sections} timed`,
        seconds: c.average,
        color: CLASS_HEX,
        faded: selected !== null && selected !== c.grade,
        detail:
          c.average === null
            ? `${c.label}: no sections timed yet (${c.sections} to go)`
            : `${c.label} averaged ${mmss(c.average)} over ${c.students} students in ${c.timed.length} section${c.timed.length === 1 ? "" : "s"}` +
              (c.quickest && c.slowest && c.timed.length > 1 ? `, from ${c.quickest.label} ${mmss(c.quickest.seconds)} to ${c.slowest.label} ${mmss(c.slowest.seconds)}` : ""),
      }))}
    />
  );
}

/** Each class's average against the school's, in seconds: quicker to the left, slower to the right. */
export function VsSchoolChart({ classes, schoolAverage, selected }: { classes: ClassStats[]; schoolAverage: number | null; selected: number | null }) {
  if (schoolAverage === null) return <p className="text-[14px] text-muted">No times yet.</p>;
  const diffs = classes.map((c) => (c.average === null ? null : c.average - schoolAverage));
  const reach = Math.max(5, Math.ceil(Math.max(...diffs.map((d) => Math.abs(d ?? 0))) / 5) * 5);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
        <Legend
          items={[
            { label: "Quicker than the school", color: GROUP_HEX.quicker },
            { label: "Slower than the school", color: GROUP_HEX.slower },
          ]}
        />
        <span>
          School average <b className="tabular-nums text-content">{mmss(schoolAverage)}</b>
        </span>
      </div>
      <ul className="space-y-3">
        {classes.map((c, i) => {
          const d = diffs[i];
          const width = d === null ? 0 : (Math.abs(d) / reach) * 50;
          const faded = selected !== null && selected !== c.grade;
          return (
            <li key={c.grade} className={`grid grid-cols-[4.5rem_1fr_6.5rem] items-center gap-3 transition-opacity sm:grid-cols-[5.5rem_1fr_7rem] ${faded ? "opacity-40" : ""}`}>
              <span className="text-[14.5px] font-extrabold text-content">{c.label}</span>
              <div className="relative h-8" role="img" aria-label={d === null ? `${c.label}: not timed yet` : `${c.label}: ${vsWords(d)} than the school average`}>
                <span aria-hidden className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#8C97AB]" />
                {d !== null && (
                  <span
                    className={`absolute top-1 h-6 ${d < 0 ? "rounded-l-[4px]" : "rounded-r-[4px]"}`}
                    style={{
                      width: `${Math.max(width, 0.6)}%`,
                      [d < 0 ? "right" : "left"]: "calc(50% + 1px)",
                      background: d < 0 ? GROUP_HEX.quicker : GROUP_HEX.slower,
                    }}
                  />
                )}
              </div>
              <span className={`whitespace-nowrap text-[13px] tabular-nums ${d === null ? "text-muted" : "font-bold text-content"}`}>
                {d === null ? "Not timed yet" : Math.round(d) === 0 ? "Level" : `${gap(d)} ${d < 0 ? "quicker" : "slower"}`}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 grid grid-cols-[4.5rem_1fr_6.5rem] gap-3 text-[12px] tabular-nums text-muted sm:grid-cols-[5.5rem_1fr_7rem]">
        <span />
        <div className="relative h-4">
          {[-reach, -reach / 2, 0, reach / 2, reach].map((t) => (
            <span
              key={t}
              className={`absolute whitespace-nowrap ${t === -reach ? "" : t === reach ? "-translate-x-full" : "-translate-x-1/2"}`}
              style={{ left: `${50 + (t / reach) * 50}%` }}
            >
              {t === 0 ? "0" : `${t > 0 ? "+" : "−"}${Math.abs(t)} s`}
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  );
}

/** One chart per class: every section's average time by fitness group, with the class average. */
export function ClassSectionCharts({ classes }: { classes: ClassStats[] }) {
  const timed = classes.filter((c) => c.timed.length > 0);
  // One scale for every class, so their bars compare directly.
  const top = minuteScale(timed.flatMap((c) => c.timed.map((s) => s.seconds)));
  const waiting = classes.filter((c) => c.timed.length === 0);
  return (
    <div className="space-y-4">
      <Legend
        items={[...GROUPS.map((g) => ({ label: GROUP_LABEL[g], color: GROUP_HEX[g] })), { label: "Class average (dashed line)", color: AVERAGE_HEX }]}
      />
      <div className={`grid gap-4 ${timed.length > 1 ? "xl:grid-cols-2" : ""}`}>
        {timed.map((c) => {
          const slots: (SectionResult | string)[] = [...c.timed, ...c.waiting].sort((p, q) =>
            (typeof p === "string" ? p : p.label).localeCompare(typeof q === "string" ? q : q.label, undefined, { numeric: true })
          );
          return (
            <section key={c.grade} className="min-w-0 rounded-xl border border-line p-4">
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[16px] font-extrabold text-content">{c.label}</h3>
                <span className="text-[13px] text-muted">
                  Average <b className="tabular-nums text-content">{mmss(c.average!)}</b>, {c.timed.length} of {c.sections} sections timed, {c.students} students
                </span>
              </div>
              <TimeColumns
                tableHeading="Section"
                height={170}
                reference={c.average!}
                top={top}
                bars={slots.map((s) =>
                  typeof s === "string"
                    ? { key: s, label: s, seconds: null, color: "", detail: `${s}: not timed yet` }
                    : {
                        key: s.label,
                        label: s.label,
                        seconds: s.seconds,
                        color: s.group ? GROUP_HEX[s.group] : "#8C97AB",
                        detail:
                          `${s.label} averaged ${mmss(s.seconds)}` +
                          (s.students !== null ? ` with ${s.students} students` : "") +
                          (s.group ? `, ${GROUP_LABEL[s.group].toLowerCase()}` : "") +
                          `, ${vsWords(s.vsClass)} than the ${c.label} average`,
                      }
                )}
              />
            </section>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <p className="rounded-xl bg-elevated px-4 py-3 text-[14px] text-content">
          <b>Not timed yet:</b> {waiting.map((c) => `${c.label} (${c.sections} sections)`).join(", ")}. Their charts appear once times are in the sheet.
        </p>
      )}
    </div>
  );
}
