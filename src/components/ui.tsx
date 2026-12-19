"use client";

// The dashboard's building blocks, after the KLUTCH Dashboard deck: white
// rounded cards, coloured-border stat tiles, navy table headers, and pills
// for sport and status. Every coloured mark also carries a word or an icon.

import { forwardRef, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "@/lib/store";
import { PROGRAMME } from "@/lib/programme";
import { SPORT_ICON, type Sport } from "@/lib/types";
import { Icon, type IconName } from "./icons";

// ---------------- Modal ----------------
// Portaled to <body>: a fixed overlay under <main> (which animates with a
// transform) would otherwise be positioned against <main>, not the viewport.
export const Modal = forwardRef<
  HTMLDivElement,
  { onClose: () => void; children: React.ReactNode; className?: string; label?: string }
>(function Modal({ onClose, children, className = "", label }, ref) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-klutch-navy/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`animate-fade-up scrollbar-thin max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-surface shadow-modal ${className}`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
});

export function ModalHeader({ title, sub, onClose }: { title: string; sub?: React.ReactNode; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
      <div>
        <h2 className="text-[1.375rem] font-extrabold leading-tight tracking-[-0.01em] text-content">{title}</h2>
        {sub && <div className="mt-1 text-[14px] text-muted">{sub}</div>}
      </div>
      <IconButton icon="x" label="Close" onClick={onClose} />
    </div>
  );
}

// ---------------- Cards and page structure ----------------
// min-w-0 lets a card in a grid shrink to its column; wide tables inside scroll instead.
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-w-0 rounded-2xl border border-line/80 bg-surface shadow-card ${className}`}>{children}</div>;
}

/** A card with a title and the deck's short orange rule after it. */
export function Panel({
  title,
  sub,
  right,
  children,
  className = "",
  bodyClassName = "",
}: {
  title: string;
  sub?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card className={`flex flex-col p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-3 text-[1.1875rem] font-extrabold leading-tight tracking-[-0.01em] text-content">
            {title}
            <span aria-hidden className="h-[3px] w-9 shrink-0 rounded-full bg-klutch-orange" />
          </h2>
          {sub && <p className="mt-1 text-[13.5px] text-muted">{sub}</p>}
        </div>
        {right}
      </div>
      <div className={`min-w-0 flex-1 ${bodyClassName}`}>{children}</div>
    </Card>
  );
}

/** A navy title bar with the brand's orange and lime slashes, as on the deck's team and results panels. */
export function BannerTitle({ children, icon, right }: { children: React.ReactNode; icon?: IconName; right?: React.ReactNode }) {
  return (
    <div className="relative flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-1 overflow-hidden rounded-t-2xl bg-klutch-navy-2 py-2 pl-5 pr-20 text-[1.0625rem] font-bold leading-snug text-white">
      {icon && <Icon name={icon} size={18} />}
      {children}
      {right && <span className="ml-auto text-[14px] font-semibold text-white/85">{right}</span>}
      <span aria-hidden className="absolute -right-1 top-0 h-11 w-16 skew-x-[-28deg]">
        <span className="absolute inset-y-0 left-0 w-3 bg-klutch-orange" />
        <span className="absolute inset-y-0 left-4 w-3 bg-klutch-lime" />
        <span className="absolute inset-y-0 left-8 w-10 bg-surface" />
      </span>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  sub,
  icon,
  actions,
  school = false,
}: {
  eyebrow?: string;
  title: string;
  sub?: React.ReactNode;
  icon?: IconName;
  actions?: React.ReactNode;
  school?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        {icon && <Icon name={icon} size={44} strokeWidth={1.6} className="mt-1 hidden shrink-0 text-content sm:block" />}
        <div className="min-w-0">
          {eyebrow && <div className="text-[14px] font-bold tracking-[0.04em] text-accent">{eyebrow}</div>}
          <h1 className="text-[2rem] font-black leading-[1.05] tracking-[-0.02em] text-content sm:text-[2.375rem]">{title}</h1>
          {sub && <div className="mt-1.5 text-[15px] text-muted">{sub}</div>}
          <span aria-hidden className="mt-3 block h-1 w-16 rounded-full bg-klutch-orange" />
        </div>
      </div>
      {(actions || school) && (
        <div className="flex flex-wrap items-center gap-3 xl:justify-end">
          {school && <SchoolBadge />}
          {actions}
        </div>
      )}
    </div>
  );
}

/** The school the dashboard is about: its logo, campus and programme. */
export function SchoolBadge() {
  return (
    <div className="flex items-center gap-4 xl:border-l xl:border-line xl:pl-5">
      <SchoolLogo className="h-12" />
      <div className="text-[13.5px] leading-snug text-muted">
        <div className="text-[15px] font-extrabold text-content">Mallapur, Classes 8–12</div>
        Programme: {PROGRAMME.periodLabel}
      </div>
    </div>
  );
}

/** Johnson Grammar School's logo (supplied by the school), on a transparent background. */
export function SchoolLogo({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small fixed asset, sized by height
    <img src="/brand/jgs-logo.png" alt="Johnson Grammar School, ICSE & ISC" width={560} height={166} className={`w-auto shrink-0 ${className}`} />
  );
}

// ---------------- Stat tiles ----------------
const TILE_TONE = {
  blue: { border: "border-[#3B82F6]", icon: "text-[#2563EB]" },
  green: { border: "border-[#4CAF50]", icon: "text-[#2E9B3B]" },
  orange: { border: "border-[#FF9F2E]", icon: "text-[#F28500]" },
  red: { border: "border-[#F05252]", icon: "text-[#E02424]" },
  purple: { border: "border-[#A78BFA]", icon: "text-[#7C3AED]" },
} as const;
export type Tone = keyof typeof TILE_TONE;

/** White tile with a coloured border, an outline icon, a label and a big figure. */
export function StatTile({
  label,
  value,
  extra,
  sub,
  icon,
  tone = "blue",
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  extra?: React.ReactNode; // "(90%)" beside the figure
  sub?: React.ReactNode;
  icon: IconName;
  tone?: Tone;
  onClick?: () => void;
}) {
  const t = TILE_TONE[tone];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`flex items-center gap-4 rounded-2xl border-[1.5px] ${t.border} bg-surface px-5 py-4 text-left shadow-card ${
        onClick ? "transition-transform hover:-translate-y-0.5" : ""
      }`}
    >
      <Icon name={icon} size={40} strokeWidth={1.7} className={`shrink-0 ${t.icon}`} />
      <div className="min-w-0">
        <div className="text-[15px] font-semibold leading-tight text-content">{label}</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-[2rem] font-black leading-none tracking-[-0.02em] tabular-nums text-content">{value}</span>
          {extra && <span className="text-[15px] font-bold tabular-nums text-content">{extra}</span>}
        </div>
        {sub && <div className="mt-1 text-[12.5px] text-muted">{sub}</div>}
      </div>
    </Tag>
  );
}

const HERO_TONE = {
  blue: { wash: "from-[#1D6CF0]", chip: "bg-[#1D6CF0]/25 text-[#8DB8FF]", edge: "bg-[#2F7CF6]" },
  green: { wash: "from-[#3FAE2A]", chip: "bg-[#3FAE2A]/25 text-[#A6E58F]", edge: "bg-[#4CBB17]" },
  orange: { wash: "from-[#FF8900]", chip: "bg-[#FF8900]/25 text-[#FFC27A]", edge: "bg-[#FF8900]" },
  red: { wash: "from-[#F05252]", chip: "bg-[#F05252]/25 text-[#FFADAD]", edge: "bg-[#F05252]" },
  purple: { wash: "from-[#8B5CF6]", chip: "bg-[#8B5CF6]/25 text-[#C9B5FF]", edge: "bg-[#8B5CF6]" },
} as const;

/** Navy tile with a coloured wash, for the overview pages' headline figures. */
export function HeroTile({ label, value, sub, icon, tone = "blue" }: { label: string; value: React.ReactNode; sub?: string; icon: IconName; tone?: Tone }) {
  const t = HERO_TONE[tone];
  return (
    <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-klutch-navy-2 px-5 py-4 text-white shadow-card">
      <span aria-hidden className={`pointer-events-none absolute -bottom-10 -right-8 h-28 w-40 rotate-[-18deg] bg-gradient-to-l ${t.wash} to-transparent opacity-80`} />
      <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 ${t.edge}`} />
      <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${t.chip}`}>
        <Icon name={icon} size={26} strokeWidth={1.8} />
      </span>
      <div className="relative min-w-0">
        <div className="text-[2rem] font-black leading-none tracking-[-0.02em] tabular-nums">{value}</div>
        <div className="mt-1 text-[14px] font-medium text-white/85">{label}</div>
        {sub && <div className="mt-0.5 text-[12.5px] text-white/65">{sub}</div>}
      </div>
    </div>
  );
}

export function TileRow({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 | 5 | 6 }) {
  const layout = {
    3: "sm:grid-cols-3",
    4: "sm:grid-cols-2 xl:grid-cols-4",
    5: "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5",
    6: "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6",
  }[cols];
  return <div className={`grid grid-cols-1 gap-4 ${layout}`}>{children}</div>;
}

// ---------------- Pills ----------------
const PILL_TONE = {
  green: "bg-[#E3F5E6] text-[#16733A]",
  red: "bg-[#FDE8E8] text-[#C42828]",
  orange: "bg-[#FFF0DC] text-[#A65800]",
  yellow: "bg-[#FFF4CC] text-[#6E4E00]",
  blue: "bg-[#E3EEFF] text-[#0050C8]",
  grey: "bg-[#EEF1F6] text-[#475573]",
  purple: "bg-[#F0E9FF] text-[#6B2BD9]",
  peach: "bg-[#FFE9D6] text-[#A84A00]",
  lime: "bg-[#E4F4D8] text-[#1F6B26]",
  berry: "bg-[#FBE4F1] text-[#9C1F6E]",
} as const;
export type PillTone = keyof typeof PILL_TONE;

export function Pill({ tone, children, icon }: { tone: PillTone; children: React.ReactNode; icon?: IconName }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-[3px] text-[13px] font-semibold ${PILL_TONE[tone]}`}>
      {icon && <Icon name={icon} size={13} strokeWidth={2.2} />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, PillTone> = {
  Done: "green",
  Completed: "green",
  Present: "green",
  Active: "green",
  Winner: "green",
  Postponed: "orange",
  Late: "orange",
  "Not Done": "red",
  Cancelled: "red",
  Missed: "red",
  Absent: "red",
  Inactive: "grey",
  Holiday: "purple",
  "Not reported": "grey",
  Upcoming: "blue",
  Scheduled: "blue",
  School: "blue",
  KLUTCH: "orange",
  Admin: "purple",
  Coach: "lime",
  Invited: "blue",
  Pending: "orange",
  Approved: "green",
  Rejected: "red",
};

export function StatusPill({ value, label }: { value: string; label?: string }) {
  return <Pill tone={STATUS_TONE[value] ?? "grey"}>{label ?? value}</Pill>;
}

// JGS's house colours, as the school gave them (5 Dec 2026). Aryabhatta's red
// and Insat's green look alike to red-green colour-blind readers, so a house is
// always shown with its name, never by its colour alone.
const HOUSE_STYLE: Record<string, { hex: string; pill: string }> = {
  aryabhatta: { hex: "#E02424", pill: "bg-[#FDE8E8] text-[#9B1C1C]" },
  insat: { hex: "#2E9B3B", pill: "bg-[#E3F5E6] text-[#16733A]" },
  rohini: { hex: "#1D6CF0", pill: "bg-[#E3EEFF] text-[#0050C8]" },
  bhaskara: { hex: "#F5C400", pill: "bg-[#FFF6CC] text-[#7A5A00]" },
};
const houseStyle = (house: string) => HOUSE_STYLE[house.trim().toLowerCase()] ?? { hex: "#94A3B8", pill: "bg-[#EEF1F6] text-[#475573]" };
export const houseHex = (house: string) => houseStyle(house).hex;
/** A house's pale fill and dark ink (Tailwind classes), for boxes holding its name. */
export const houseTint = (house: string) => houseStyle(house).pill;

/** A house's name on its colour, with a dot of the full colour. */
export function HousePill({ house, size = "md" }: { house: string; size?: "md" | "lg" }) {
  const st = houseStyle(house);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold ${st.pill} ${
        size === "lg" ? "px-3.5 py-1 text-[14.5px]" : "px-3 py-[3px] text-[13px]"
      }`}
    >
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: st.hex }} />
      {house}
    </span>
  );
}

export const SPORT_PILL: Record<Sport, PillTone> = { Basketball: "peach", Volleyball: "blue", Badminton: "berry", "Supervised Free Play": "grey" };

export function SportPill({ sport }: { sport: Sport | null }) {
  if (!sport) return <Pill tone="grey">Sport to confirm</Pill>;
  return <Pill tone={SPORT_PILL[sport]}>{sport}</Pill>;
}

/** Sport icon in its colour beside the name, as in the deck's registers. */
export function SportLabel({ sport, className = "" }: { sport: Sport | null; className?: string }) {
  if (!sport) return <span className={`text-faint ${className}`}>Sport to confirm</span>;
  return (
    <span className={`inline-flex items-center gap-2 font-semibold text-content ${className}`}>
      <Icon name={SPORT_ICON[sport]} size={20} strokeWidth={1.8} style={{ color: SPORT_HEX[sport] }} />
      {sport}
    </span>
  );
}

// Sport identity colours, checked as a set for colour-blind separation (OKLab
// ΔE ≥ 17 between every pair for protan, deutan and tritan vision). Badminton's
// berry stays clear of the status greens, reds and ambers. Supervised Free Play
// (added 18 Dec 2026) is a dark slate: teals and greys fell under ΔE 8 against
// the berry for deutan or protan vision; the slate keeps the set's ΔE ≥ 17.
export const SPORT_HEX: Record<Sport, string> = { Basketball: "#FF9A1F", Volleyball: "#006CF6", Badminton: "#C2338F", "Supervised Free Play": "#1F2A44" };

// ---------------- Buttons ----------------
export function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  icon,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  icon?: IconName;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-klutch-blue px-5 text-[15px] font-bold text-white shadow-[0_6px_16px_-8px_rgba(0,108,246,0.8)] transition-colors hover:bg-klutch-blue-hover active:translate-y-px disabled:cursor-not-allowed disabled:bg-content/10 disabled:text-faint disabled:shadow-none ${className}`}
    >
      {icon && <Icon name={icon} size={18} strokeWidth={2.2} />}
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  icon,
  disabled = false,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  icon?: IconName;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-[15px] font-bold text-[#0050C8] shadow-card transition-colors hover:border-klutch-blue disabled:cursor-not-allowed disabled:text-faint"
    >
      {icon && <Icon name={icon} size={18} strokeWidth={2.1} />}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  tone = "default",
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  tone?: "default" | "danger" | "good";
  disabled?: boolean;
}) {
  const color = { default: "text-content hover:bg-elevated", danger: "text-[#E02424] hover:bg-[#FDE8E8]", good: "text-[#2E9B3B] hover:bg-[#E3F5E6]" }[tone];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-lg p-2 transition-colors disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent ${color}`}
    >
      <Icon name={icon} size={20} strokeWidth={1.9} />
    </button>
  );
}

/** Text-style action for small inline links. */
export function LinkButton({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="text-[13.5px] font-bold text-accent underline-offset-2 hover:underline">
      {children}
    </button>
  );
}

// ---------------- Forms and filters ----------------
export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-bold text-content">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12.5px] text-muted">{hint}</span>}
    </label>
  );
}

/** A row of labelled filters in a card, as above every register in the deck. */
export function FilterBar({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Card className="mb-6 flex flex-wrap items-end gap-x-5 gap-y-3 px-5 py-4">
      {children}
      {actions && <div className="ml-auto flex flex-wrap items-end gap-3">{actions}</div>}
    </Card>
  );
}

export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  width = "w-44",
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  width?: string;
}) {
  return (
    <label className={`block ${width}`}>
      <span className="mb-1.5 block text-[14px] font-bold text-content">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="k-field">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{label}</span>
      <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="k-field pl-10" />
    </label>
  );
}

// ---------------- Table ----------------
export function Table({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`scrollbar-thin overflow-x-auto rounded-xl ${className}`}>
      <table className="w-full border-collapse text-[14.5px] tabular-nums">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return (
    <thead>
      <tr className="bg-klutch-navy-2 text-white">{children}</tr>
    </thead>
  );
}

export function Th({ children, className = "", align = "left" }: { children?: React.ReactNode; className?: string; align?: "left" | "center" | "right" }) {
  const a = { left: "text-left", center: "text-center", right: "text-right" }[align];
  return <th className={`whitespace-nowrap px-4 py-3 text-[14px] font-bold first:pl-5 last:pr-5 ${a} ${className}`}>{children}</th>;
}

export function Td({
  children,
  className = "",
  align = "left",
  title,
}: {
  children?: React.ReactNode;
  className?: string;
  align?: "left" | "center" | "right";
  title?: string;
}) {
  const a = { left: "text-left", center: "text-center", right: "text-right" }[align];
  return (
    <td title={title} className={`whitespace-nowrap px-4 py-3 text-content first:pl-5 last:pr-5 ${a} ${className}`}>
      {children}
    </td>
  );
}

export function Tr({ children, onClick, faded = false }: { children: React.ReactNode; onClick?: () => void; faded?: boolean }) {
  return (
    <tr
      onClick={onClick}
      className={`border-b border-line/80 transition-colors last:border-b-0 hover:bg-[#F3F7FF] ${onClick ? "cursor-pointer" : ""} ${faded ? "opacity-55" : ""}`}
    >
      {children}
    </tr>
  );
}

export function Empty({ children, cols }: { children: React.ReactNode; cols: number }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-12 text-center text-[14.5px] text-muted">
        {children}
      </td>
    </tr>
  );
}

// ---------------- Paging ----------------
/** Splits a list into pages; resets to page 1 when the list's identity key changes. */
export function usePaging<T>(items: T[], perPage: number, resetKey: string) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, pages);
  const shown = useMemo(() => items.slice((current - 1) * perPage, current * perPage), [items, current, perPage]);
  return { page: current, pages, setPage, shown, from: items.length ? (current - 1) * perPage + 1 : 0, to: Math.min(items.length, current * perPage), total: items.length };
}

export function Pagination({
  page,
  pages,
  from,
  to,
  total,
  noun,
  onPage,
}: {
  page: number;
  pages: number;
  from: number;
  to: number;
  total: number;
  noun: string;
  onPage: (p: number) => void;
}) {
  // First, last, and up to two either side of the current page.
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  // The current page's colours replace the others rather than adding to them:
  // with both bg-surface and bg-klutch-blue on it, the number went white on white.
  const base = "flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-[15px] font-semibold shadow-card transition-colors hover:border-klutch-blue disabled:opacity-40";
  const btn = `${base} border-line bg-surface text-content`;
  const current = `${base} border-klutch-blue bg-klutch-blue text-white`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <span className="text-[15px] text-content">
        {total ? `Showing ${from}–${to} of ${total} ${noun}` : `No ${noun}`}
      </span>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-2">
          <button className={btn} onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Previous page">
            <Icon name="chevron-left" size={18} />
          </button>
          {nums.map((n, i) => (
            <span key={n} className="flex items-center gap-2">
              {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
              <button
                className={n === page ? current : btn}
                onClick={() => onPage(n)}
                aria-current={n === page ? "page" : undefined}
              >
                {n}
              </button>
            </span>
          ))}
          <button className={btn} onClick={() => onPage(page + 1)} disabled={page === pages} aria-label="Next page">
            <Icon name="chevron-right" size={18} />
          </button>
        </nav>
      )}
    </div>
  );
}

// ---------------- People ----------------
export const AVATAR_TONES = ["bg-[#E3EEFF] text-[#0050C8]", "bg-[#FFE9D6] text-[#A84A00]", "bg-[#E4F4D8] text-[#1F6B26]", "bg-[#F0E9FF] text-[#6B2BD9]"];

/** Initials in a circle; the dashboard shows no photos. */
/** The small face crop of a coach's photo ("/coaches/kanna.jpg" -> "/coaches/kanna-face.jpg"). */
export const facePhoto = (url: string) => url.replace(/^(\/coaches\/[a-z0-9-]+)\.jpg$/, "$1-face.jpg");

export function Avatar({ name, size = 40, index = 0, photo }: { name: string; size?: number; index?: number; photo?: string | null }) {
  if (photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static photos; no optimisation needed
      <img
        src={facePhoto(photo)}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full bg-elevated object-cover ring-2 ring-surface"
        style={{ width: size, height: size }}
      />
    );
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-extrabold ${AVATAR_TONES[index % AVATAR_TONES.length]}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials}
    </span>
  );
}

// ---------------- Meter ----------------
export function Meter({ value, color = "bg-klutch-blue", label }: { value: number; color?: string; label?: string }) {
  return (
    <div className="meter" role="img" aria-label={label ?? `${Math.round(value)}%`}>
      <div className={`h-full origin-left rounded-full ${color} animate-grow-bar`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/** A small note under a panel, e.g. what a figure counts. */
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-2 text-[13px] text-muted">
      <Icon name="info" size={15} className="mt-[2px] shrink-0" />
      <span>{children}</span>
    </p>
  );
}

// ---------------- Toasts ----------------
export function ToastHost() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} id={t.id} text={t.text} onDone={dismissToast} />
      ))}
    </div>
  );
}

function ToastItem({ id, text, onDone }: { id: number; text: string; onDone: (id: number) => void }) {
  useEffect(() => {
    const t = setTimeout(() => onDone(id), 3200);
    return () => clearTimeout(t);
  }, [id, onDone]);
  return (
    <div
      role="status"
      className="animate-fade-up pointer-events-auto flex items-center gap-3 rounded-xl bg-klutch-navy px-4 py-3 text-[14px] text-white shadow-modal"
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-klutch-lime text-klutch-navy">
        <Icon name="check" size={14} strokeWidth={2.6} />
      </span>
      <span className="flex-1">{text}</span>
    </div>
  );
}
