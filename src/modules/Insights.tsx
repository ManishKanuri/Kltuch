"use client";

// The programme in pictures, on the Programme Overview for the school and
// admins: the planned sport mix, each week's outcomes, the drills taught, the
// sports each class played and every section's season so far. All of it
// follows the overview's filters, except the planned mix, which is the whole
// programme's plan.

import { useMemo, useState } from "react";
import { bucketOf, isHoliday, tally, type Bucket, type Tally } from "@/lib/analytics";
import { shortDay } from "@/lib/dates";
import { PROGRAMME, SPORT_PLAN, sectionOf } from "@/lib/programme";
import { SPORTS, TAUGHT_SPORTS, type Session, type Sport } from "@/lib/types";
import { BUCKET_HEX, Donut, HBars, HOLIDAY_HEX, Legend, SplitBars, StackedColumns } from "@/components/charts";
import { SPORT_HEX } from "@/components/ui";
import { byClass, sessionClass, weekDates } from "./shared";

// ---------------- What happened to a session ----------------
type Outcome = Bucket | "Holiday";

const OUTCOMES: { key: Outcome; label: string; color: string }[] = [
  { key: "Done", label: "Completed", color: BUCKET_HEX.Done },
  { key: "Missed", label: "Missed", color: BUCKET_HEX.Missed },
  { key: "Postponed", label: "Postponed", color: BUCKET_HEX.Postponed },
  { key: "Holiday", label: "Holiday", color: HOLIDAY_HEX },
  { key: "Not reported", label: "Not recorded", color: BUCKET_HEX["Not reported"] },
  { key: "Upcoming", label: "Still to come", color: BUCKET_HEX.Upcoming },
];
const OUTCOME = Object.fromEntries(OUTCOMES.map((o) => [o.key, o])) as Record<Outcome, (typeof OUTCOMES)[number]>;

const outcomeOf = (s: Session, today: string): Outcome => (isHoliday(s) ? "Holiday" : bucketOf(s, today));

const tallyValues = (t: Tally) => [t.Done, t.Missed, t.Postponed, t.holiday, t["Not reported"], t.Upcoming];

// ---------------- Sport mix ----------------
/** The planned share of each taught sport, beside the sessions each sport (free play too) has completed. */
export function SportMix({ sessions }: { sessions: Session[] }) {
  const completed = (sport: Sport) => sessions.filter((s) => s.sport === sport && s.status === "Done").length;
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <Donut
        segments={TAUGHT_SPORTS.map((sport) => ({ label: sport, value: SPORT_PLAN[sport], color: SPORT_HEX[sport] }))}
        format={(v) => `${v}%`}
        label={`Planned sport mix: ${TAUGHT_SPORTS.map((s) => `${s} ${SPORT_PLAN[s]}%`).join(", ")}`}
        center={
          <>
            <span className="text-[2rem] font-black leading-none tabular-nums text-content">{TAUGHT_SPORTS.length}</span>
            <span className="mt-1 text-[13px] font-semibold text-muted">Sports</span>
          </>
        }
      />
      <table className="w-full flex-1 text-[15px] tabular-nums">
        <thead>
          <tr className="text-left text-[12.5px] text-muted">
            <th className="pb-2 font-semibold">Sport</th>
            <th className="pb-2 text-right font-semibold">Planned</th>
            <th className="pb-2 text-right font-semibold">Completed</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {SPORTS.map((sport) => {
            const n = completed(sport);
            return (
              <tr key={sport}>
                <td className="py-2.5">
                  <span className="flex items-center gap-2.5 font-semibold text-content">
                    <span className="h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ background: SPORT_HEX[sport] }} />
                    {sport}
                  </span>
                </td>
                <td className={`py-2.5 text-right ${SPORT_PLAN[sport] ? "font-bold text-content" : "text-muted"}`}>{SPORT_PLAN[sport] ? `${SPORT_PLAN[sport]}%` : "No share"}</td>
                <td className={`py-2.5 text-right ${n ? "font-bold text-content" : "text-muted"}`}>{n || "None yet"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- Week by week ----------------
/** Every teaching week's sessions, split by what happened. */
export function WeekByWeek({ weeks }: { weeks: { week: number; tally: Tally }[] }) {
  if (!weeks.length) return <p className="py-4 text-[14px] text-muted">No sessions match these filters.</p>;
  const groups = weeks.map((w) => ({ label: `W${w.week}`, sub: weekDates(w.week), values: tallyValues(w.tally) }));
  // Outcomes nobody has had stay out of the legend; colours stay with their outcome.
  const used = OUTCOMES.map((_, i) => groups.some((g) => g.values[i] > 0));
  return (
    <StackedColumns
      groups={groups.map((g) => ({ ...g, values: g.values.filter((_, i) => used[i]) }))}
      series={OUTCOMES.filter((_, i) => used[i]).map((o) => ({ label: o.label, color: o.color }))}
      tableHeading="Week"
      totalLabel="Sessions"
    />
  );
}

// ---------------- Skills practised ----------------
/** The drills taught in completed sessions, most taught first, in the sport's colour. */
export function SkillsPractised({ sessions }: { sessions: Session[] }) {
  const done = sessions.filter((s) => s.status === "Done");
  const withDrill = done.filter((s) => s.activity?.trim());
  const counts = new Map<string, { activity: string; sport: Sport | null; n: number }>();
  for (const s of withDrill) {
    const activity = s.activity!.trim();
    const key = `${activity.toLowerCase()}|${s.sport}`;
    const c = counts.get(key) ?? { activity, sport: s.sport, n: 0 };
    c.n += 1;
    counts.set(key, c);
  }
  const rows = [...counts.values()].sort((a, b) => b.n - a.n || a.activity.localeCompare(b.activity)).slice(0, 8);
  return (
    <div>
      <HBars
        rows={rows.map((r) => ({
          label: r.activity,
          sub: r.sport ?? "Sport to confirm",
          value: r.n,
          color: r.sport ? SPORT_HEX[r.sport] : "#94A3B8",
        }))}
        empty="No drills recorded on completed sessions yet."
      />
      {withDrill.length > 0 && (
        <p className="mt-4 text-[13px] text-muted">
          From the {withDrill.length} of {done.length} completed sessions with a drill recorded.
        </p>
      )}
    </div>
  );
}

// ---------------- Sports by class ----------------
/** Completed sessions per class, split by sport. */
export function SportsByClass({ sessions }: { sessions: Session[] }) {
  const done = sessions.filter((s) => s.status === "Done");
  const classes = [...new Set(done.map(sessionClass))].sort(byClass);
  return (
    <SplitBars
      rows={classes.map((c) => ({ label: c, values: SPORTS.map((sp) => done.filter((s) => sessionClass(s) === c && s.sport === sp).length) }))}
      series={SPORTS.map((s) => ({ label: s, color: SPORT_HEX[s] }))}
      tableHeading="Class"
      empty="No completed sessions match these filters."
    />
  );
}

// ---------------- Season register ----------------
/**
 * Every section as a small card of weeks: one square per teaching week,
 * coloured by what happened, six to a row (one block). It grows as weeks are
 * planned in the session sheet.
 */
export function SeasonRegister({ sessions, today }: { sessions: Session[]; today: string }) {
  const [table, setTable] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);

  const sections = useMemo(() => {
    const byGroup = new Map<string, Session[]>();
    for (const s of sessions) byGroup.set(s.groupLabel, [...(byGroup.get(s.groupLabel) ?? []), s]);
    return [...byGroup]
      .map(([group, list]) => ({
        group,
        cls: sessionClass(list[0]),
        list: [...list].sort((a, b) => a.date.localeCompare(b.date)),
        tally: tally(list, today),
      }))
      .sort((a, b) => byClass(a.cls, b.cls) || a.group.localeCompare(b.group, undefined, { numeric: true }));
  }, [sessions, today]);

  if (!sections.length) return <p className="py-4 text-[14px] text-muted">No sessions match these filters.</p>;

  const classes = [...new Set(sections.map((s) => s.cls))];
  const blocks = [...new Set(sessions.map((s) => s.block))].sort((a, b) => a - b);
  const reached = sections.filter((s) => s.tally.Done > 0).length;
  const focused = sections.find((s) => s.group === focus) ?? null;
  const used = new Set(sessions.map((s) => outcomeOf(s, today)));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <p className="text-[15px] text-muted">
          <span className="mr-2 text-[2.25rem] font-black leading-none tabular-nums text-content">{reached}</span>
          of {sections.length} sections have had a completed PET session
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Legend items={OUTCOMES.filter((o) => used.has(o.key)).map((o) => ({ label: o.label, color: o.color }))} />
          <button onClick={() => setTable((t) => !t)} className="text-[13px] font-bold text-accent underline-offset-2 hover:underline">
            {table ? "Show as chart" : "Show as table"}
          </button>
        </div>
      </div>

      {table ? (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-2 pr-3 font-semibold">Section</th>
                {OUTCOMES.map((o) => (
                  <th key={o.key} className="px-2 py-2 text-right font-semibold">
                    {o.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sections.map((sec) => (
                <tr key={sec.group} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 font-semibold text-content">{sec.group}</td>
                  {tallyValues(sec.tally).map((v, i) => (
                    <td key={i} className="px-2 py-1.5 text-right">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div aria-live="polite" className="mb-3 min-h-[22px] text-[13px] text-muted">
            {focused ? (
              <>
                <span className="font-bold text-content">{focused.group}</span>
                {focused.list.map((s) => (
                  <span key={s.id} className="ml-3 inline-block whitespace-nowrap">
                    W{s.teachingWeek} {shortDay(s.date)}: <b className="text-content">{OUTCOME[outcomeOf(s, today)].label}</b>
                    {s.sport && `, ${s.sport}`}
                    {s.activity && `, ${s.activity}`}
                  </span>
                ))}
              </>
            ) : (
              "Hover or tap a section for its weeks."
            )}
          </div>
          <div className="space-y-4">
            {classes.map((cls) => {
              const mine = sections.filter((s) => s.cls === cls);
              return (
                <div key={cls}>
                  <div className="mb-1.5 flex items-baseline gap-2">
                    <span className="text-[14.5px] font-extrabold text-content">{cls}</span>
                    <span className="text-[12.5px] text-muted">
                      {mine.length} section{mine.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {/* One shared column width, so sections line up from class to class. */}
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">
                    {mine.map((sec) => (
                      <li key={sec.group}>
                        <button
                          type="button"
                          onMouseEnter={() => setFocus(sec.group)}
                          onMouseLeave={() => setFocus((f) => (f === sec.group ? null : f))}
                          onFocus={() => setFocus(sec.group)}
                          onBlur={() => setFocus((f) => (f === sec.group ? null : f))}
                          aria-label={`${sec.group}: ${sec.tally.Done} of ${sec.tally.due} due sessions completed`}
                          className={`w-full rounded-lg border px-2 pb-2 pt-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-klutch-blue ${
                            focus === sec.group ? "border-klutch-blue bg-[#F3F7FF]" : "border-line bg-surface"
                          }`}
                        >
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="text-[13px] font-extrabold text-content">{sectionOf(sec.group)}</span>
                            <span className="text-[11.5px] tabular-nums text-muted">
                              {sec.tally.Done}/{sec.tally.due}
                            </span>
                          </span>
                          <span className="mt-1.5 flex flex-col gap-[3px]">
                            {blocks.map((b) => (
                              <span key={b} className="flex gap-[3px]">
                                {Array.from({ length: PROGRAMME.weeksPerBlock }, (_, i) => {
                                  const week = (b - 1) * PROGRAMME.weeksPerBlock + i + 1;
                                  const outs = sec.list.filter((s) => s.teachingWeek === week).map((s) => outcomeOf(s, today));
                                  return (
                                    <span
                                      key={week}
                                      className="flex h-[11px] w-[11px] gap-px overflow-hidden rounded-[3px]"
                                      style={outs.length ? undefined : { boxShadow: "inset 0 0 0 1px #DCE3EE" }}
                                    >
                                      {outs.map((o, k) => (
                                        <span key={k} className="h-full flex-1" style={{ background: OUTCOME[o].color }} />
                                      ))}
                                    </span>
                                  );
                                })}
                              </span>
                            ))}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
