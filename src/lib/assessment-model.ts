// Fitness assessment analysis: class-wise statistics and three small models
// over the session sheet's Assessments tab (one average time per class section).
//
//   - Fitness groups: k-means clustering (k = 3) of the sections' average times
//     into a quicker, a middle and a slower group, so the natural breaks in the
//     times decide the groups rather than fixed cut-offs.
//   - Class-year trend: a linear regression of section time on class (weighted
//     by students timed), with a 95% range for the slope and the share of the
//     differences between sections that class year explains (R²).
//   - Standouts: sections far from the rest by a robust z-score (distance from
//     the median in median absolute deviations), which one extreme section
//     can't distort the way it distorts a mean.
// It also checks the times against the PET sessions each section completed
// (Pearson r, raw and within class year).
//
// Everything runs in the browser on the latest sheet data, so the insights
// follow the sheet. Lower times are better (a timed run).

import type { ClassAssessment, Session } from "./types";

export type GroupKey = "quicker" | "middle" | "slower";
export const GROUP_LABEL: Record<GroupKey, string> = { quicker: "Quicker group", middle: "Middle group", slower: "Slower group" };
// Blue to grey to orange: an ordered, colour-blind-safe scale (checked with the
// dataviz palette validator); every use also prints the group's name.
export const GROUP_HEX: Record<GroupKey, string> = { quicker: "#0A4FD0", middle: "#8C97AB", slower: "#F28500" };

export interface SectionResult {
  label: string; // "9A"
  grade: number;
  section: string;
  seconds: number;
  students: number | null;
  remarks: string | null;
  group: GroupKey | null; // null with too few sections to group
  z: number | null; // robust z-score against every section timed
  vsClass: number; // seconds against its class's average (negative = quicker)
  sessionsDone: number; // completed PET sessions for the section so far
}

export interface ClassStats {
  grade: number;
  label: string; // "Class 9"
  sections: number; // sections listed for the class
  timed: SectionResult[];
  waiting: string[]; // sections not timed yet: ["8A", …]
  students: number;
  average: number | null; // weighted by students timed
  median: number | null;
  quickest: SectionResult | null;
  slowest: SectionResult | null;
  groups: Record<GroupKey, number>;
}

export interface FitnessGroup {
  key: GroupKey;
  centre: number;
  min: number;
  max: number;
  members: SectionResult[];
}

export interface Trend {
  perYear: number; // seconds per class year (positive = older classes slower)
  low: number; // 95% range for perYear
  high: number;
  r2: number;
  n: number;
}

export interface ProgrammeLink {
  r: number; // completed sessions against time, all sections
  withinClass: number; // the same after taking out class year
  n: number;
}

export interface Insight {
  key: string;
  tone: "good" | "attention" | "info";
  title: string;
  body: string;
}

export interface AssessmentAnalysis {
  assessment: string;
  sections: SectionResult[]; // timed sections, by class then section
  waiting: { label: string; grade: number; remarks: string | null }[];
  classes: ClassStats[];
  totalSections: number;
  students: number;
  average: number | null; // every student timed, weighted by section
  median: number | null;
  groups: FitnessGroup[]; // quicker first; empty below MIN_TO_GROUP
  trend: Trend | null;
  link: ProgrammeLink | null;
  insights: Insight[];
}

const MIN_TO_GROUP = 6;
const STANDOUT_Z = 2;
const FEW_STUDENTS = 15;

// ---------- Formatting ----------

/** 194 -> "3:14". */
export function mmss(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A gap in time, in words: 37 -> "37 s", 93 -> "1 min 33 s". */
export function gap(seconds: number): string {
  const s = Math.round(Math.abs(seconds));
  if (s < 60) return `${s} s`;
  return s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`;
}

/** -41 -> "41 s quicker", 52 -> "52 s slower". */
export const vsWords = (seconds: number) => (Math.round(seconds) === 0 ? "level" : `${gap(seconds)} ${seconds < 0 ? "quicker" : "slower"}`);

const listWords = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

// ---------- Statistics ----------

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function weightedMean(xs: number[], ws: number[]): number | null {
  const w = sum(ws);
  return w > 0 ? sum(xs.map((x, i) => x * ws[i])) / w : null;
}

function pearson(x: number[], y: number[]): number | null {
  if (x.length < 4) return null;
  const mx = sum(x) / x.length;
  const my = sum(y) / y.length;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  x.forEach((xi, i) => {
    sxy += (xi - mx) * (y[i] - my);
    sxx += (xi - mx) ** 2;
    syy += (y[i] - my) ** 2;
  });
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

// Two-sided 95% t values by degrees of freedom.
const T95: [number, number][] = [
  [1, 12.71], [2, 4.3], [3, 3.18], [4, 2.78], [5, 2.57], [6, 2.45], [7, 2.36], [8, 2.31], [9, 2.26], [10, 2.23],
  [12, 2.18], [15, 2.13], [20, 2.09], [25, 2.06], [30, 2.04], [40, 2.02], [60, 2.0], [120, 1.98],
];
const t95 = (df: number) => T95.find(([d]) => df <= d)?.[1] ?? 1.96;

/** Weighted least squares of y on x: slope, its 95% range, R² and residuals. */
export function regression(x: number[], y: number[], w: number[]) {
  const n = x.length;
  const mx = weightedMean(x, w);
  const my = weightedMean(y, w);
  if (n < 4 || mx === null || my === null) return null;
  const sxx = sum(x.map((xi, i) => w[i] * (xi - mx) ** 2));
  if (sxx === 0) return null;
  const slope = sum(x.map((xi, i) => w[i] * (xi - mx) * (y[i] - my))) / sxx;
  const intercept = my - slope * mx;
  const residuals = y.map((yi, i) => yi - (intercept + slope * x[i]));
  const sse = sum(residuals.map((r, i) => w[i] * r * r));
  const sst = sum(y.map((yi, i) => w[i] * (yi - my) ** 2));
  const se = Math.sqrt(sse / (n - 2) / sxx);
  const half = t95(n - 2) * se;
  return { slope, intercept, low: slope - half, high: slope + half, r2: sst > 0 ? 1 - sse / sst : 0, residuals };
}

/**
 * One-dimensional k-means. Starts from evenly spaced quantiles, so the same
 * times always give the same groups. Returns each point's group, ordered by
 * centre (0 = lowest).
 */
export function kMeans1D(xs: number[], k: number): { centres: number[]; groupOf: number[] } {
  const sorted = [...xs].sort((a, b) => a - b);
  const distinct = new Set(xs).size;
  k = Math.max(1, Math.min(k, distinct));
  let centres = Array.from({ length: k }, (_, i) => sorted[Math.min(sorted.length - 1, Math.floor(((i + 0.5) * sorted.length) / k))]);
  let groupOf = xs.map(() => 0);
  for (let pass = 0; pass < 100; pass++) {
    groupOf = xs.map((x) => centres.reduce((best, c, i) => (Math.abs(x - c) < Math.abs(x - centres[best]) ? i : best), 0));
    const next = centres.map((c, i) => {
      const members = xs.filter((_, j) => groupOf[j] === i);
      return members.length ? sum(members) / members.length : c;
    });
    if (next.every((c, i) => c === centres[i])) break;
    centres = next;
  }
  // Renumber by centre, lowest first.
  const order = centres.map((c, i) => [c, i] as const).sort((a, b) => a[0] - b[0]);
  const rank = new Map(order.map(([, i], r) => [i, r]));
  return { centres: order.map(([c]) => c), groupOf: groupOf.map((g) => rank.get(g)!) };
}

// ---------- The analysis ----------

/** The assessments in the data, the most sections timed first. */
export function assessmentNames(rows: ClassAssessment[]): string[] {
  const timed = new Map<string, number>();
  for (const r of rows) timed.set(r.assessment, (timed.get(r.assessment) ?? 0) + (r.completed ? 1 : 0));
  return [...timed].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
}

const bySection = (a: { grade: number; section: string }, b: { grade: number; section: string }) =>
  a.grade - b.grade || a.section.localeCompare(b.section, undefined, { numeric: true });

/** Completed PET sessions per section label ("10J/10L" counts for both). */
function sessionsDone(sessions: Session[], today: string): Map<string, number> {
  const done = new Map<string, number>();
  for (const s of sessions) {
    if (s.status !== "Done" || s.date > today) continue;
    for (const label of s.groupLabel.split("/")) done.set(label.trim(), (done.get(label.trim()) ?? 0) + 1);
  }
  return done;
}

export function analyseAssessments(rows: ClassAssessment[], assessment: string, sessions: Session[], today: string): AssessmentAnalysis {
  const mine = rows.filter((r) => r.assessment === assessment).sort(bySection);
  const done = sessionsDone(sessions, today);
  const timedRows = mine.filter((r) => r.completed && r.avgSeconds !== null);

  // Class averages first: each section is compared with its own class.
  const grades = [...new Set(mine.map((r) => r.grade))].sort((a, b) => a - b);
  const classAverage = new Map<number, number | null>();
  for (const g of grades) {
    const t = timedRows.filter((r) => r.grade === g);
    classAverage.set(
      g,
      weightedMean(
        t.map((r) => r.avgSeconds!),
        t.map((r) => r.students ?? 1)
      )
    );
  }

  const times = timedRows.map((r) => r.avgSeconds!);
  const mid = median(times);
  const mad = mid === null ? null : (median(times.map((t) => Math.abs(t - mid))) ?? 0) * 1.4826;
  const clusters = timedRows.length >= MIN_TO_GROUP ? kMeans1D(times, 3) : null;
  const keyFor = (rank: number, count: number): GroupKey => (count === 1 ? "middle" : count === 2 ? (rank === 0 ? "quicker" : "slower") : (["quicker", "middle", "slower"] as const)[rank]);

  const sections: SectionResult[] = timedRows.map((r, i) => ({
    label: r.label,
    grade: r.grade,
    section: r.section,
    seconds: r.avgSeconds!,
    students: r.students,
    remarks: r.remarks,
    group: clusters ? keyFor(clusters.groupOf[i], clusters.centres.length) : null,
    z: mid !== null && mad ? (r.avgSeconds! - mid) / mad : null,
    vsClass: r.avgSeconds! - (classAverage.get(r.grade) ?? r.avgSeconds!),
    sessionsDone: done.get(r.label) ?? 0,
  }));

  const groups: FitnessGroup[] = clusters
    ? clusters.centres.map((centre, rank) => {
        const members = sections.filter((_, i) => clusters.groupOf[i] === rank);
        return { key: keyFor(rank, clusters.centres.length), centre, min: Math.min(...members.map((m) => m.seconds)), max: Math.max(...members.map((m) => m.seconds)), members };
      })
    : [];

  const classes: ClassStats[] = grades.map((g) => {
    const listed = mine.filter((r) => r.grade === g);
    const timed = sections.filter((s) => s.grade === g);
    const quickest = timed.reduce<SectionResult | null>((best, s) => (!best || s.seconds < best.seconds ? s : best), null);
    const slowest = timed.reduce<SectionResult | null>((worst, s) => (!worst || s.seconds > worst.seconds ? s : worst), null);
    return {
      grade: g,
      label: `Class ${g}`,
      sections: listed.length,
      timed,
      waiting: listed.filter((r) => !r.completed).map((r) => r.label),
      students: sum(timed.map((s) => s.students ?? 0)),
      average: classAverage.get(g) ?? null,
      median: median(timed.map((s) => s.seconds)),
      quickest,
      slowest,
      groups: {
        quicker: timed.filter((s) => s.group === "quicker").length,
        middle: timed.filter((s) => s.group === "middle").length,
        slower: timed.filter((s) => s.group === "slower").length,
      },
    };
  });

  const fit = regression(
    sections.map((s) => s.grade),
    sections.map((s) => s.seconds),
    sections.map((s) => s.students ?? 1)
  );
  const trend: Trend | null = fit && new Set(sections.map((s) => s.grade)).size >= 2 ? { perYear: fit.slope, low: fit.low, high: fit.high, r2: fit.r2, n: sections.length } : null;

  const withSessions = sections.filter((s) => s.sessionsDone > 0);
  const r = pearson(
    withSessions.map((s) => s.sessionsDone),
    withSessions.map((s) => s.seconds)
  );
  const within = pearson(
    withSessions.map((s) => s.sessionsDone),
    withSessions.map((s) => s.vsClass)
  );
  const link: ProgrammeLink | null = r === null || within === null ? null : { r, withinClass: within, n: withSessions.length };

  const analysis: AssessmentAnalysis = {
    assessment,
    sections,
    waiting: mine.filter((r) => !r.completed).map((r) => ({ label: r.label, grade: r.grade, remarks: r.remarks })),
    classes,
    totalSections: mine.length,
    students: sum(sections.map((s) => s.students ?? 0)),
    average: weightedMean(
      sections.map((s) => s.seconds),
      sections.map((s) => s.students ?? 1)
    ),
    median: mid,
    groups,
    trend,
    link,
    insights: [],
  };
  analysis.insights = insightsFor(analysis);
  return analysis;
}

// ---------- In words ----------

const strength = (r: number) => (Math.abs(r) < 0.2 ? "no clear" : Math.abs(r) < 0.4 ? "a weak" : Math.abs(r) < 0.6 ? "a moderate" : "a strong");
const r2 = (r: number) => r.toFixed(2).replace(/^(-?)0\./, "$10.").replace("-", "−");

function insightsFor(a: AssessmentAnalysis): Insight[] {
  const out: Insight[] = [];
  const slower = a.groups.find((g) => g.key === "slower");
  const middle = a.groups.find((g) => g.key === "middle");
  const quicker = a.groups.find((g) => g.key === "quicker");

  // Sections far out from the rest (robust z-score).
  const standouts = a.sections.filter((s) => s.z !== null && Math.abs(s.z) >= STANDOUT_Z);
  const slowOut = standouts.filter((s) => s.z! > 0).sort((x, y) => y.seconds - x.seconds);
  const fastOut = standouts.filter((s) => s.z! < 0).sort((x, y) => x.seconds - y.seconds);
  const outlierWords = (list: SectionResult[]) =>
    `${listWords(list.map((s) => s.label))} ${list.length === 1 ? "sits" : "sit"} further out than the spread of the other sections explains, so check ${list.length === 1 ? "its" : "their"} timings too.`;

  if (slower) {
    const names = [...slower.members].sort((x, y) => y.seconds - x.seconds).map((m) => `${m.label} (${mmss(m.seconds)})`);
    const inGroup = slowOut.filter((s) => s.group === "slower");
    out.push({
      key: "slower",
      tone: "attention",
      title: `${slower.members.length === 1 ? "One section needs" : `${slower.members.length} sections need`} stamina work`,
      body:
        `The model groups ${listWords(names)} as the slower group, averaging ${mmss(slower.centre)}` +
        (middle ? `, ${gap(slower.centre - middle.centre)} behind the middle group (${mmss(middle.centre)}).` : ".") +
        (inGroup.length ? ` ${outlierWords(inGroup)}` : "") +
        " Extra endurance work in their PET sessions would help most here.",
    });
  }

  const widest = [...a.classes].filter((c) => c.timed.length >= 2).sort((x, y) => y.slowest!.seconds - y.quickest!.seconds - (x.slowest!.seconds - x.quickest!.seconds))[0];
  const averages = a.classes.filter((c) => c.average !== null);
  if (a.trend && widest && averages.length >= 2) {
    const lo = averages.reduce((m, c) => (c.average! < m.average! ? c : m));
    const hi = averages.reduce((m, c) => (c.average! > m.average! ? c : m));
    const spread = widest.slowest!.seconds - widest.quickest!.seconds;
    const reliable = a.trend.low > 0 || a.trend.high < 0;
    const share = Math.round(a.trend.r2 * 100);
    out.push({
      key: "trend",
      tone: "info",
      title: share < 30 ? "The section matters more than the class year" : a.trend.perYear > 0 ? "Older classes are slower" : "Older classes are quicker",
      body:
        `Class averages run from ${mmss(lo.average!)} (${lo.label}) to ${mmss(hi.average!)} (${hi.label}): about ${gap(a.trend.perYear)} ${a.trend.perYear >= 0 ? "slower" : "quicker"} per class year` +
        (reliable ? "" : ", a gap too small to be sure of") +
        `. Class year explains only ${share}% of the differences, while within ${widest.label} alone times range ${gap(spread)} (${widest.quickest!.label} ${mmss(widest.quickest!.seconds)} to ${widest.slowest!.label} ${mmss(widest.slowest!.seconds)}).`,
    });
  }

  const lead = fastOut.length ? fastOut : quicker ? [...quicker.members].sort((x, y) => x.seconds - y.seconds).slice(0, 2) : [];
  if (lead.length && a.median !== null) {
    const few = lead.filter((s) => s.students !== null && s.students < FEW_STUDENTS);
    const behind = gap(a.median - lead[lead.length - 1].seconds);
    out.push({
      key: "quickest",
      tone: "good",
      title: `${listWords(lead.map((s) => s.label))} ${lead.length === 1 ? "leads" : "lead"} the school`,
      body:
        (lead.length === 1
          ? `${lead[0].label} averaged ${mmss(lead[0].seconds)}, ${behind} ahead of the school median (${mmss(a.median)})`
          : `${listWords(lead.map((s) => `${s.label} (${mmss(s.seconds)})`))} are ${behind} or more ahead of the school median (${mmss(a.median)})`) +
        (quicker ? `. The quicker group has ${quicker.members.length} sections averaging ${mmss(quicker.centre)}.` : ".") +
        (few.length ? ` ${listWords(few.map((s) => `${s.label}'s average comes from ${s.students} students`))}, so treat ${few.length === 1 ? "that lead" : "those leads"} with care.` : ""),
    });
  }

  // A slow standout outside the slower group (only when there are no groups).
  const looseSlow = slowOut.filter((s) => s.group !== "slower");
  if (looseSlow.length && a.median !== null) {
    out.push({
      key: "outliers",
      tone: "attention",
      title: `${listWords(looseSlow.map((s) => s.label))} ${looseSlow.length === 1 ? "stands" : "stand"} out as slow`,
      body: `${listWords(looseSlow.map((s) => `${s.label} (${mmss(s.seconds)}) is ${gap(s.seconds - a.median!)} behind the median`))}. ${outlierWords(looseSlow)}`,
    });
  }

  if (a.link) {
    const { r, withinClass, n } = a.link;
    out.push({
      key: "link",
      tone: "info",
      title: Math.abs(withinClass) < 0.2 ? "Too early to see PET sessions in the times" : withinClass < 0 ? "More PET sessions, quicker times" : "More PET sessions haven't meant quicker times yet",
      body:
        `Across ${n} sections, completed PET sessions and 600m times show ${strength(r)} link (r = ${r2(r)})` +
        (Math.abs(r - withinClass) >= 0.1
          ? `; within a class year it ${Math.abs(withinClass) < 0.2 ? "all but disappears" : "is weaker"} (r = ${r2(withinClass)}), so most of it comes from the differences between class years.`
          : ".") +
        " Timing the same sections again after the next block will show whether the programme moves them.",
    });
  }

  if (a.waiting.length) {
    const whole = a.classes.filter((c) => c.timed.length === 0).map((c, i) => `${c.label} (all ${c.sections}${i === 0 ? " sections" : ""})`);
    const loose = a.waiting.filter((w) => !a.classes.find((c) => c.grade === w.grade && c.timed.length === 0)).map((w) => w.label);
    out.push({
      key: "waiting",
      tone: "info",
      title: `${a.waiting.length} of ${a.totalSections} sections still to be timed`,
      body: `No results yet for ${listWords([...whole, ...loose])}. Once their times are in the sheet, the groups and trends here update on their own.`,
    });
  }
  return out;
}
