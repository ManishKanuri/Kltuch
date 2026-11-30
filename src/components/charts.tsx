"use client";

// Charts in the deck's style: donuts, grouped bars, horizontal bars and
// stacked status bars. Each has a legend or direct labels, a readout for the
// hovered mark, and (for the bigger charts) a table view, so no value depends
// on colour alone.

import { useState } from "react";
import { BUCKETS, type Bucket, type Tally } from "@/lib/analytics";

// Status colours. As a set they stay distinguishable for protan, deutan and
// tritan colour vision (OKLab ΔE ≥ 10 between every pair). The light ones fall
// under 3:1 on white, so every chart that uses them also labels its values.
export const BUCKET_HEX: Record<Bucket, string> = {
  Done: "#16733A",
  Missed: "#FF6B6B",
  Postponed: "#F7A93B",
  "Not reported": "#A3ADBF",
  Upcoming: "#DDE4EF",
};

export const BUCKET_LABEL: Record<Bucket, string> = {
  Done: "Done",
  Missed: "Missed (not done or cancelled)",
  Postponed: "Postponed",
  "Not reported": "Not reported yet",
  Upcoming: "Still to come",
};

// A holiday is no class at all, so it sits apart from the outcomes above but is
// checked with them (ΔE ≥ 14 against each for every colour vision).
export const HOLIDAY_HEX = "#8B5CF6";

// Completed against scheduled, as on the deck's weekly trend and coach charts.
export const PAIR_HEX = { done: "#0A4FD0", planned: "#B9D3FF" };

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export const bucketLegend = (buckets: Bucket[] = BUCKETS) => buckets.map((b) => ({ label: BUCKET_LABEL[b], color: BUCKET_HEX[b] }));

function ViewToggle({ table, onChange }: { table: boolean; onChange: (table: boolean) => void }) {
  return (
    <button onClick={() => onChange(!table)} className="text-[13px] font-bold text-accent underline-offset-2 hover:underline">
      {table ? "Show as chart" : "Show as table"}
    </button>
  );
}

/** A scale to just above n, with four or five round ticks (0, 10, 20 … rather than 0, 13, 25 …). */
function niceScale(n: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((st) => Math.ceil(n / st) <= 5) ?? 1000;
  const max = Math.max(step, Math.ceil(n / step) * step);
  return { max, ticks: Array.from({ length: max / step + 1 }, (_, i) => i * step) };
}

// ---------------- Donut ----------------
export interface Segment {
  label: string;
  value: number;
  color: string;
}

/** A ring split into segments with 2px gaps; the centre holds the headline figure. */
export function Donut({
  segments,
  center,
  size = 176,
  thickness = 24,
  label,
  format = (v) => String(v),
}: {
  segments: Segment[];
  center?: React.ReactNode;
  size?: number;
  thickness?: number;
  label: string;
  /** How a hovered segment's value reads in the centre, e.g. as a percentage. */
  format?: (value: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = segments.reduce((n, s) => n + s.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const shown = segments.filter((s) => s.value > 0);
  const gap = shown.length > 1 ? 2 : 0;
  let offset = 0;
  const hovered = hover !== null ? shown[hover] : null;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2F8" strokeWidth={thickness} />
        {total > 0 &&
          shown.map((s, i) => {
            const len = (s.value / total) * c;
            const dash = Math.max(0, len - gap);
            const el = (
              <circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={hover === i ? thickness + 4 : thickness}
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                className="cursor-default transition-[stroke-width]"
              >
                <title>{`${s.label}: ${format(s.value)}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {hovered ? (
          <>
            <span className="text-[1.75rem] font-black leading-none tabular-nums text-content">{format(hovered.value)}</span>
            <span className="mt-1 max-w-[70%] text-[12.5px] font-semibold leading-tight text-muted">{hovered.label}</span>
          </>
        ) : (
          center
        )}
      </div>
    </div>
  );
}

/** The donut's key: colour, label, count and share, in text. */
export function DonutKey({ segments, showZero = false }: { segments: Segment[]; showZero?: boolean }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  return (
    <ul className="space-y-2.5">
      {segments
        .filter((s) => showZero || s.value > 0)
        .map((s) => (
          <li key={s.label} className="flex items-center gap-2.5 text-[15px]">
            <span className="h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ background: s.color }} />
            <span className="font-semibold text-content">{s.label}</span>
            <span className="ml-auto pl-3 font-bold tabular-nums text-content">
              {s.value}
              <span className="ml-1.5 font-semibold text-muted">({total ? Math.round((s.value / total) * 100) : 0}%)</span>
            </span>
          </li>
        ))}
      {total === 0 && <li className="text-[14px] text-muted">Nothing to show yet.</li>}
    </ul>
  );
}

// ---------------- Grouped vertical bars ----------------
export interface BarGroup {
  label: string;
  sub?: string;
  values: number[];
}

/**
 * Vertical bars, one cluster per group (a week, a class, a coach) and one bar
 * per series, with the value on top of each bar.
 */
export function GroupedBars({
  groups,
  series,
  height = 200,
  yLabel,
  tableHeading = "",
}: {
  groups: BarGroup[];
  series: { label: string; color: string }[];
  height?: number;
  yLabel?: string;
  tableHeading?: string;
}) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const { max, ticks } = niceScale(Math.max(1, ...groups.flatMap((g) => g.values)));
  // Narrower bars when there are many, so a small panel still fits them all.
  const bars = groups.length * series.length;
  const barW = bars > 10 ? 14 : bars > 6 ? 20 : series.length > 1 ? 26 : 40;
  const TOP = 22; // room for the tallest bar's value label
  const focus = hover !== null ? groups[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {series.length > 1 ? <Legend items={series} /> : <span />}
        <ViewToggle table={table} onChange={setTable} />
      </div>
      {table ? (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-2 pr-3 font-semibold">{tableHeading}</th>
                {series.map((s) => (
                  <th key={s.label} className="px-2 py-2 text-right font-semibold">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.label} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 text-content">
                    {g.label} {g.sub && <span className="text-muted">{g.sub}</span>}
                  </td>
                  {g.values.map((v, i) => (
                    <td key={i} className="px-2 py-1.5 text-right font-semibold">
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
          <div aria-live="polite" className="mb-2 min-h-[22px] text-[13px] text-muted">
            {focus ? (
              <>
                <span className="font-bold text-content">
                  {focus.label} {focus.sub}
                </span>
                {series.map((s, i) => (
                  <span key={s.label} className="ml-3">
                    {s.label}: <span className="font-bold tabular-nums text-content">{focus.values[i]}</span>
                  </span>
                ))}
              </>
            ) : (
              "Hover or tap a bar for its numbers."
            )}
          </div>
          <div className="flex gap-2">
            {yLabel && (
              <div className="flex w-4 items-center justify-center" style={{ height }}>
                <span className="-rotate-90 whitespace-nowrap text-[12px] font-semibold text-muted">{yLabel}</span>
              </div>
            )}
            <div className="relative w-7 shrink-0 text-[12px] tabular-nums text-muted" style={{ height, marginTop: TOP }}>
              {ticks.map((t) => (
                <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: height - (t / max) * height }}>
                  {t}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 border-t border-line/80" style={{ top: TOP + height - (t / max) * height }} />
              ))}
              <div className="scrollbar-thin relative overflow-x-auto">
                <div className="flex min-w-max items-end justify-around gap-1" style={{ height: TOP + height + 44 }}>
                  {groups.map((g, gi) => (
                    <button
                      key={g.label}
                      type="button"
                      onMouseEnter={() => setHover(gi)}
                      onMouseLeave={() => setHover((h) => (h === gi ? null : h))}
                      onFocus={() => setHover(gi)}
                      onBlur={() => setHover((h) => (h === gi ? null : h))}
                      aria-label={`${g.label} ${g.sub ?? ""}: ${series.map((s, i) => `${s.label} ${g.values[i]}`).join(", ")}`}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md px-0.5 outline-none focus-visible:ring-2 focus-visible:ring-klutch-blue"
                    >
                      <div className={`flex items-end gap-[3px] transition-opacity ${hover !== null && hover !== gi ? "opacity-55" : ""}`}>
                        {g.values.map((v, i) => (
                          <div key={i} className="flex flex-col items-center justify-end" style={{ width: barW }}>
                            <span className="mb-1 text-[12.5px] font-bold tabular-nums text-content">{v}</span>
                            <div
                              className="w-full rounded-t-[5px]"
                              style={{ height: Math.max(v ? 2 : 0, (v / max) * height), background: series[i].color }}
                            />
                          </div>
                        ))}
                      </div>
                      <span className="mt-2 h-[34px] whitespace-nowrap text-center text-[13px] font-bold leading-tight text-content">
                        {g.label}
                        {g.sub && <span className="block text-[11.5px] font-medium text-muted">{g.sub}</span>}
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

// ---------------- Horizontal bars ----------------
/** One bar per row on a shared scale, with the figure at the end. */
export function HBars({
  rows,
  max,
  color = "linear-gradient(90deg,#1D6CF0,#4F95FF)",
  empty = "Nothing to show yet.",
}: {
  rows: { label: string; value: number; display?: string; sub?: string; color?: string }[];
  max?: number;
  color?: string;
  empty?: string;
}) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-4 text-[14px] text-muted">{empty}</p>;
  return (
    // One set of columns for every row (subgrid), so all bars start at the same point.
    <ul className="grid grid-cols-[fit-content(7.5rem)_1fr_auto] gap-x-3 gap-y-3.5 sm:grid-cols-[fit-content(11rem)_1fr_auto]">
      {rows.map((r) => (
        <li key={`${r.label}|${r.sub ?? ""}`} className="col-span-3 grid grid-cols-subgrid items-center">
          <span className="text-[14.5px] font-semibold text-content">
            {r.label}
            {r.sub && <span className="block text-[12px] font-medium text-muted">{r.sub}</span>}
          </span>
          <div className="h-5 overflow-hidden rounded-[6px] bg-[#EEF2F8]">
            <div className="h-full rounded-[6px]" style={{ width: `${Math.min(100, (r.value / top) * 100)}%`, background: r.color ?? color }} />
          </div>
          <span className="min-w-[2.5rem] text-right text-[14.5px] font-bold tabular-nums text-content">{r.display ?? r.value}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------------- Stacked status bars ----------------
export interface StackedRow {
  label: string;
  sub?: string;
  tally: Tally;
}

/** One bar per row split by what happened, all on one scale. */
export function StackedRows({ rows, buckets = BUCKETS }: { rows: StackedRow[]; buckets?: Bucket[] }) {
  const [table, setTable] = useState(false);
  const total = (r: StackedRow) => buckets.reduce((n, b) => n + r.tally[b], 0);
  const max = Math.max(1, ...rows.map(total));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Legend items={bucketLegend(buckets)} />
        <ViewToggle table={table} onChange={setTable} />
      </div>
      {table ? (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-2 pr-3 font-semibold"> </th>
                {buckets.map((b) => (
                  <th key={b} className="px-2 py-2 text-right font-semibold">
                    {b === "Upcoming" ? "To come" : b}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 text-content">{r.label}</td>
                  {buckets.map((b) => (
                    <td key={b} className="px-2 py-1.5 text-right font-semibold">
                      {r.tally[b]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const shown = buckets.filter((b) => r.tally[b] > 0);
            return (
              <li key={r.label}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="font-bold text-content">
                    {r.label}
                    {r.sub && <span className="ml-2 font-medium text-muted">{r.sub}</span>}
                  </span>
                  <span className="shrink-0 text-[13px] tabular-nums text-muted">
                    {r.tally.due ? `${r.tally.Done} of ${r.tally.due} due done` : `${total(r)} to come`}
                  </span>
                </div>
                <div
                  className="flex h-3.5 gap-[2px]"
                  style={{ width: `${(total(r) / max) * 100}%` }}
                  title={shown.map((b) => `${b}: ${r.tally[b]}`).join(", ")}
                >
                  {shown.map((b, idx) => (
                    <div
                      key={b}
                      className={`h-full ${idx === 0 ? "rounded-l-[5px]" : ""} ${idx === shown.length - 1 ? "rounded-r-[5px]" : ""}`}
                      style={{ flexGrow: r.tally[b], flexBasis: 0, minWidth: 2, background: BUCKET_HEX[b] }}
                    />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------- Stacked columns ----------------
export interface Series {
  label: string;
  color: string;
}

/**
 * One column per group (a teaching week), split bottom-up by series, with the
 * group's total on top. Segments are separated by a 2px gap and only the top
 * one is rounded, so every column stands square on the baseline.
 */
export function StackedColumns({
  groups,
  series,
  height = 190,
  tableHeading = "",
  totalLabel = "Total",
}: {
  groups: BarGroup[];
  series: Series[];
  height?: number;
  tableHeading?: string;
  totalLabel?: string;
}) {
  const [table, setTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const sum = (g: BarGroup) => g.values.reduce((n, v) => n + v, 0);
  const { max, ticks } = niceScale(Math.max(1, ...groups.map(sum)));
  const colW = groups.length > 16 ? 16 : groups.length > 8 ? 26 : 44;
  const TOP = 22;
  const focus = hover !== null ? groups[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Legend items={series} />
        <ViewToggle table={table} onChange={setTable} />
      </div>
      {table ? (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-2 pr-3 font-semibold">{tableHeading}</th>
                {series.map((s) => (
                  <th key={s.label} className="px-2 py-2 text-right font-semibold">
                    {s.label}
                  </th>
                ))}
                <th className="px-2 py-2 text-right font-semibold">{totalLabel}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.label} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 text-content">
                    {g.label} {g.sub && <span className="text-muted">{g.sub}</span>}
                  </td>
                  {g.values.map((v, i) => (
                    <td key={i} className="px-2 py-1.5 text-right font-semibold">
                      {v}
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right font-bold">{sum(g)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div aria-live="polite" className="mb-2 min-h-[22px] text-[13px] text-muted">
            {focus ? (
              <>
                <span className="font-bold text-content">
                  {focus.label} {focus.sub}
                </span>
                {series.map((s, i) =>
                  focus.values[i] ? (
                    <span key={s.label} className="ml-3 whitespace-nowrap">
                      {s.label}: <span className="font-bold tabular-nums text-content">{focus.values[i]}</span>
                    </span>
                  ) : null
                )}
              </>
            ) : (
              "Hover or tap a column for its numbers."
            )}
          </div>
          <div className="flex gap-2">
            <div className="relative w-7 shrink-0 text-[12px] tabular-nums text-muted" style={{ height, marginTop: TOP }}>
              {ticks.map((t) => (
                <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: height - (t / max) * height }}>
                  {t}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 border-t border-line/80" style={{ top: TOP + height - (t / max) * height }} />
              ))}
              <div className="scrollbar-thin relative overflow-x-auto">
                <div className="flex min-w-max items-end justify-around gap-1" style={{ height: TOP + height + 44 }}>
                  {groups.map((g, gi) => {
                    const total = sum(g);
                    const parts = g.values.map((v, i) => ({ v, color: series[i].color })).filter((p) => p.v > 0);
                    return (
                      <button
                        key={g.label}
                        type="button"
                        onMouseEnter={() => setHover(gi)}
                        onMouseLeave={() => setHover((h) => (h === gi ? null : h))}
                        onFocus={() => setHover(gi)}
                        onBlur={() => setHover((h) => (h === gi ? null : h))}
                        aria-label={`${g.label} ${g.sub ?? ""}: ${series.map((s, i) => `${s.label} ${g.values[i]}`).join(", ")}`}
                        className="flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md px-1 outline-none focus-visible:ring-2 focus-visible:ring-klutch-blue"
                      >
                        <div className={`flex flex-col items-center transition-opacity ${hover !== null && hover !== gi ? "opacity-55" : ""}`} style={{ width: colW }}>
                          <span className="mb-1 text-[12.5px] font-bold tabular-nums text-content">{total}</span>
                          <div className="flex w-full flex-col-reverse gap-[2px]" style={{ height: (total / max) * height }}>
                            {parts.map((p, i) => (
                              <div
                                key={i}
                                className={i === parts.length - 1 ? "rounded-t-[4px]" : ""}
                                style={{ flexGrow: p.v, flexBasis: 0, minHeight: 2, background: p.color }}
                              />
                            ))}
                          </div>
                        </div>
                        <span className="mt-2 h-[34px] whitespace-nowrap text-center text-[13px] font-bold leading-tight text-content">
                          {g.label}
                          {g.sub && <span className="block text-[11.5px] font-medium text-muted">{g.sub}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- Split bars ----------------
/**
 * One horizontal bar per row on a shared scale, split by series, with each
 * part's count written beneath it so no value depends on colour alone.
 */
export function SplitBars({
  rows,
  series,
  empty = "Nothing to show yet.",
  tableHeading = "",
}: {
  rows: BarGroup[];
  series: Series[];
  empty?: string;
  tableHeading?: string;
}) {
  const [table, setTable] = useState(false);
  const sum = (r: BarGroup) => r.values.reduce((n, v) => n + v, 0);
  const max = Math.max(1, ...rows.map(sum));
  if (!rows.length || rows.every((r) => sum(r) === 0)) return <p className="py-4 text-[14px] text-muted">{empty}</p>;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Legend items={series} />
        <ViewToggle table={table} onChange={setTable} />
      </div>
      {table ? (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-muted">
                <th className="py-2 pr-3 font-semibold">{tableHeading}</th>
                {series.map((s) => (
                  <th key={s.label} className="px-2 py-2 text-right font-semibold">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 text-content">{r.label}</td>
                  {r.values.map((v, i) => (
                    <td key={i} className="px-2 py-1.5 text-right font-semibold">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const total = sum(r);
            const parts = r.values.map((v, i) => ({ v, s: series[i] })).filter((p) => p.v > 0);
            return (
              <li key={r.label}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="font-bold text-content">{r.label}</span>
                  <span className="text-[13px] font-bold tabular-nums text-content">{total}</span>
                </div>
                <div className="flex h-3.5 gap-[2px]" style={{ width: `${(total / max) * 100}%` }}>
                  {parts.map((p, idx) => (
                    <div
                      key={p.s.label}
                      title={`${p.s.label}: ${p.v}`}
                      className={`h-full ${idx === 0 ? "rounded-l-[4px]" : ""} ${idx === parts.length - 1 ? "rounded-r-[4px]" : ""}`}
                      style={{ flexGrow: p.v, flexBasis: 0, minWidth: 2, background: p.s.color }}
                    />
                  ))}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-[12.5px] text-muted">
                  {parts.map((p) => (
                    <span key={p.s.label}>
                      {p.s.label} <b className="tabular-nums text-content">{p.v}</b>
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
