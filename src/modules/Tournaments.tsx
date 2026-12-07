"use client";

// Tournaments & Events (deck page 18, restyled after KLUTCH's awards design,
// December 2026): inter-house tournaments with a congratulations banner for
// each winner, the completed contests and the house standings with points;
// interschool events and other events. Inter-house results come from the
// session sheet's Tournament Backend tab (read every minute) and from events
// admins add here; the school and coaches view. Each house shows in its colour
// with its name (HousePill).

import { useId, useMemo, useState } from "react";
import { useStore, type EventInput } from "@/lib/store";
import { shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { EVENT_CATEGORIES, SPORTS, type EventCategory, type HouseResult, type SchoolEvent, type Sport } from "@/lib/types";
import { Icon, type IconName } from "@/components/icons";
import {
  BannerTitle,
  Card,
  Field,
  HousePill,
  houseHex,
  houseTint,
  IconButton,
  Modal,
  ModalHeader,
  PageHeader,
  Pill,
  PrimaryButton,
  SecondaryButton,
  SPORT_PILL,
  StatTile,
  TileRow,
} from "@/components/ui";

const TAB_LABEL: Record<EventCategory, string> = {
  "Inter-House": "Inter-House Tournaments",
  Interschool: "Interschool Events",
  Other: "Other Events",
};
const TAB_ICON: Record<EventCategory, IconName> = { "Inter-House": "home", Interschool: "trophy", Other: "calendar" };

const RESULTS = ["Winner", "Runner-up", "Third place", "Semi-finalist", "Participated"];
const PLACES = ["1st", "2nd", "3rd", "4th"] as const;
/** House points for first to fourth place, as in KLUTCH's tournaments design. An event added here can set its own. */
const PLACE_POINTS = [4, 2, 1, 0] as const;

/** One inter-house contest: a row of the sheet's Tournament Backend tab, or an event added here. */
interface Contest {
  id: string;
  sport: string | null;
  name: string;
  category: string; // "Juniors", "Classes 9–10, Boys", "All categories"
  places: (string | null)[]; // winner to fourth
  score: string | null; // "12–10"
  date: string | null;
  remarks: string | null;
  sheetRow: number | null;
  event: SchoolEvent | null;
}

const ALL_CATEGORIES = "All categories";
const fromSheet = (r: HouseResult): Contest => ({
  id: r.id,
  sport: r.sport,
  name: r.sport,
  category: [r.category, r.division].filter(Boolean).join(", ") || ALL_CATEGORIES,
  places: [r.winner, r.runnerUp, r.third, r.fourth],
  score: r.winnerScore && r.runnerUpScore ? `${r.winnerScore}–${r.runnerUpScore}` : null,
  date: r.date,
  remarks: r.remarks,
  sheetRow: r.sheetRow,
  event: null,
});
const fromEvent = (e: SchoolEvent): Contest => ({
  id: e.id,
  sport: e.sport,
  name: e.name,
  category: [e.classes && `Classes ${e.classes}`, e.gender].filter(Boolean).join(", ") || ALL_CATEGORIES,
  places: [e.winner, e.runnerUp, null, null],
  score: null,
  date: e.date,
  remarks: e.notes,
  sheetRow: null,
  event: e,
});
/** "Inter-House Handball, Seniors"; an event added here keeps its own name. */
const contestTitle = (c: Contest) =>
  [c.event ? c.event.name : `Inter-House ${c.name}`, c.category === ALL_CATEGORIES ? null : c.category].filter(Boolean).join(", ");

/** Latest first: by date, then (for the sheet's undated rows) the lower row. */
const latestFirst = (a: Contest, b: Contest) => (b.date ?? "").localeCompare(a.date ?? "") || (b.sheetRow ?? 0) - (a.sheetRow ?? 0);

interface Standing {
  house: string;
  places: [number, number, number, number]; // firsts, seconds, thirds, fourths
  points: number;
}

/**
 * Every house's places and points across the inter-house contests, ranked by
 * points, then firsts, seconds, thirds and fourths.
 */
function houseStandings(houses: string[], contests: Contest[]): Standing[] {
  const table = new Map<string, Standing>(houses.map((h) => [h, { house: h, places: [0, 0, 0, 0], points: 0 }]));
  const row = (house: string) => {
    if (!table.has(house)) table.set(house, { house, places: [0, 0, 0, 0], points: 0 });
    return table.get(house)!;
  };
  for (const c of contests) {
    c.places.forEach((house, i) => {
      if (house) row(house).places[i] += 1;
    });
    const own = c.event ? Object.entries(c.event.housePoints).filter(([, p]) => Number(p) > 0) : [];
    if (own.length) for (const [house, p] of own) row(house).points += Number(p);
    else c.places.forEach((house, i) => house && (row(house).points += PLACE_POINTS[i]));
  }
  return [...table.values()].sort(
    (a, b) => b.points - a.points || b.places[0] - a.places[0] || b.places[1] - a.places[1] || b.places[2] - a.places[2] || b.places[3] - a.places[3]
  );
}

const sameRank = (a: Standing, b: Standing) => a.points === b.points && a.places.every((n, i) => n === b.places[i]);

const sportPill = (sport: string | null) =>
  sport ? <Pill tone={(SPORTS as string[]).includes(sport) ? SPORT_PILL[sport as Sport] : "grey"}>{sport}</Pill> : <span className="text-muted">—</span>;

/** A winner the banner congratulates. */
interface Winner {
  key: string;
  who: string; // "Rohini House", "Team JGS"
  what: string; // "Winners of Inter-House Handball, Seniors"
  house: string | null;
}

/** Something still to come: dated, or one of the sheet's contests waiting for a date. */
interface Upcoming {
  key: string;
  name: string;
  sport: string | null;
  date: string | null;
  venue: string | null;
  row: number | null; // the sheet's row, which orders the undated
  event: SchoolEvent | null;
}

export default function Tournaments() {
  const { role, events, school, houseResults } = useStore();
  const isAdmin = role === "admin";
  const today = todayISO();
  const [tab, setTab] = useState<EventCategory>("Inter-House");
  const [editing, setEditing] = useState<SchoolEvent | "new" | null>(null);
  const [housesOpen, setHousesOpen] = useState(false);
  const houses = school?.houses ?? [];
  const isHouse = tab === "Inter-House";

  const inTab = useMemo(() => events.filter((e) => e.category === tab).sort((a, b) => b.date.localeCompare(a.date)), [events, tab]);
  const isPast = (e: SchoolEvent) => e.date <= today || !!e.winner || !!e.result;
  const past = inTab.filter(isPast);

  // Inter-house: the sheet's contests and the events added here, together.
  const contests = useMemo(
    () => [...houseResults.map(fromSheet), ...events.filter((e) => e.category === "Inter-House").map(fromEvent)],
    [houseResults, events]
  );
  const played = useMemo(
    () =>
      contests
        .filter((c) => c.places[0] || (c.event && c.event.date <= today))
        .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.sheetRow ?? 0) - (b.sheetRow ?? 0)),
    [contests, today]
  );
  const toPlay = useMemo(() => contests.filter((c) => !played.includes(c)), [contests, played]);
  const standings = useMemo(() => houseStandings(houses, contests), [houses, contests]);
  const leader = standings[0] && (standings[0].points > 0 || standings[0].places.some(Boolean)) ? standings[0] : null;
  const tiedLeaders = leader ? standings.filter((s) => sameRank(s, leader)) : [];

  const winners: Winner[] = useMemo(() => {
    if (tab === "Inter-House")
      return played
        .filter((c) => c.places[0])
        .sort(latestFirst)
        .map((c) => ({ key: c.id, who: `${c.places[0]} House`, what: `Winners of ${contestTitle(c)}`, house: c.places[0] }));
    return past
      .filter((e) => (tab === "Interschool" ? e.result === "Winner" : e.winner))
      .map((e) => ({ key: e.id, who: tab === "Interschool" ? `Team ${PROGRAMME.code}` : e.winner!, what: `Winners of ${e.name}`, house: null }));
  }, [tab, played, past]);

  const upcoming: Upcoming[] = useMemo(() => {
    const list: Upcoming[] = isHouse
      ? toPlay.map((c) => ({ key: c.id, name: contestTitle(c), sport: c.sport, date: c.date, venue: c.event?.venue ?? null, row: c.sheetRow, event: c.event }))
      : inTab
          .filter((e) => !(e.date <= today || e.winner || e.result))
          .map((e) => ({ key: e.id, name: e.name, sport: e.sport, date: e.date, venue: e.venue, row: null, event: e }));
    return list.sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.row ?? 0) - (b.row ?? 0));
  }, [isHouse, toPlay, inTab, today]);

  const participants = inTab.reduce((n, e) => n + (e.participants ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="trophy"
        title="Tournaments & Events"
        sub="Inter-house and interschool sports events, results and awards."
        school
        actions={
          isAdmin ? (
            <>
              <SecondaryButton icon="settings" onClick={() => setHousesOpen(true)}>
                Houses
              </SecondaryButton>
              <PrimaryButton icon="plus" onClick={() => setEditing("new")}>
                Add event
              </PrimaryButton>
            </>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Event type" className="flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={tab === c}
              onClick={() => setTab(c)}
              className={`inline-flex h-12 items-center gap-2.5 rounded-xl px-5 text-[15.5px] font-bold transition-colors ${
                tab === c ? "bg-klutch-navy-2 text-white shadow-card" : "border border-line bg-surface text-content shadow-card hover:border-klutch-blue"
              }`}
            >
              <Icon name={TAB_ICON[c]} size={20} strokeWidth={1.9} />
              {TAB_LABEL[c]}
            </button>
          ))}
        </div>
        <span className="inline-flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-[15px] font-bold text-content shadow-card">
          <Icon name="calendar" size={18} strokeWidth={2} />
          Academic year: {PROGRAMME.academicYear}
        </span>
      </div>

      {winners.length > 0 && <WinnerBanner key={tab} winners={winners} />}

      <TileRow cols={4}>
        {isHouse ? (
          <>
            <StatTile label="Total events" value={contests.length} icon="calendar" tone="blue" />
            <StatTile label="Completed" value={played.length} icon="check-circle" tone="green" />
            <StatTile
              label="Leading house"
              value={
                !leader ? (
                  "—"
                ) : tiedLeaders.length > 1 ? (
                  "Tied"
                ) : (
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: houseHex(leader.house) }} />
                    {leader.house}
                  </span>
                )
              }
              sub={
                !leader
                  ? "No inter-house results yet"
                  : tiedLeaders.length > 1
                    ? `${tiedLeaders.map((s) => s.house).join(" and ")}, ${leader.points} points each`
                    : `${leader.places[0]} win${leader.places[0] === 1 ? "" : "s"}, ${leader.points} points`
              }
              icon="crown"
              tone="orange"
            />
            <StatTile label="Still to play" value={toPlay.length} sub={toPlay.some((c) => !c.date) ? "Dates to be announced" : undefined} icon="clock" tone="purple" />
          </>
        ) : (
          <>
            <StatTile label="Total events" value={inTab.length} sub={participants ? `${participants} participants` : undefined} icon="calendar" tone="blue" />
            <StatTile label="Completed" value={past.length} icon="check-circle" tone="green" />
            {tab === "Interschool" ? (
              <>
                <StatTile label="Wins" value={past.filter((e) => e.result === "Winner").length} icon="trophy" tone="orange" />
                <StatTile label="Runner-up finishes" value={past.filter((e) => e.result === "Runner-up").length} icon="medal" tone="blue" />
              </>
            ) : (
              <>
                <StatTile label="Upcoming" value={upcoming.length} icon="clock" tone="orange" />
                <StatTile label="Participants" value={participants} icon="users" tone="purple" />
              </>
            )}
          </>
        )}
      </TileRow>

      {isHouse ? (
        <div className="grid gap-6 [@media(min-width:1360px)]:grid-cols-[3fr_2fr]">
          <Card className="overflow-hidden">
            <BannerTitle icon="medal">Completed Events (Inter-House)</BannerTitle>
            <CompletedTable played={played} isAdmin={isAdmin} onEdit={setEditing} />
          </Card>
          <Card className="overflow-hidden">
            <BannerTitle icon="analytics">Inter-House Standings (Overall)</BannerTitle>
            <StandingsTable standings={standings} isAdmin={isAdmin} fromEvents={contests.some((c) => c.event)} />
          </Card>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <BannerTitle icon="award">Results</BannerTitle>
          {past.length === 0 ? (
            <p className="p-5 text-[14.5px] text-muted">No results yet.{isAdmin ? " Add an event to record one." : ""}</p>
          ) : (
            <ul className="divide-y divide-line">
              {past.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <SportGlyph sport={e.sport} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-extrabold text-content">{e.name}</div>
                    <div className="text-[13.5px] text-muted">
                      {[shortDay(e.date), e.classes && `Classes ${e.classes}`, e.gender, e.venue, e.participants && `${e.participants} participants`]
                        .filter(Boolean)
                        .join(" | ")}
                    </div>
                  </div>
                  <ResultBox e={e} />
                  {isAdmin && <IconButton icon="edit" label={`Edit ${e.name}`} onClick={() => setEditing(e)} />}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <UpcomingBar items={upcoming} isAdmin={isAdmin} onEdit={setEditing} />

      {editing && <EventDialog event={editing === "new" ? null : editing} defaultCategory={tab} houses={houses} onClose={() => setEditing(null)} />}
      {housesOpen && <HousesDialog houses={houses} onClose={() => setHousesOpen(false)} />}
    </div>
  );
}

// ---------------- The congratulations banner ----------------

function WinnerBanner({ winners }: { winners: Winner[] }) {
  const [at, setAt] = useState(0);
  const w = winners[Math.min(at, winners.length - 1)];
  const step = (d: number) => setAt((i) => (i + d + winners.length) % winners.length);
  return (
    <section aria-label="Congratulations" className="relative overflow-hidden rounded-2xl bg-klutch-navy text-white shadow-card">
      <BannerBands />
      <div className="relative grid items-center gap-x-6 gap-y-3 px-5 py-5 sm:grid-cols-[9.5rem_1fr] md:grid-cols-[11.5rem_1fr_8.5rem] lg:px-10">
        <TrophyArt className="mx-auto hidden h-[8.5rem] w-auto sm:block" />
        <div className="min-w-0 text-center" aria-live="polite">
          <p className="flex items-center justify-center gap-3 text-[1.75rem] font-black italic leading-none tracking-[-0.01em] sm:text-[2.375rem]">
            <Sparks />
            Congratulations!
            <Sparks flip />
          </p>
          <p className="mx-auto mt-3 w-fit max-w-full bg-gradient-to-r from-[#E87200] to-[#CC5500] px-8 py-2 text-[1.5rem] font-black uppercase italic leading-[1.05] tracking-[0.01em] text-white [clip-path:polygon(0_0,100%_0,calc(100%-14px)_50%,100%_100%,0_100%,14px_50%)] [text-shadow:0_1px_0_rgba(0,0,0,0.25)] sm:px-10 sm:text-[2.375rem]">
            {w.who}
          </p>
          <p className="mt-3 text-balance text-[1.0625rem] font-semibold italic text-white/90 sm:text-[1.25rem]">{w.what}</p>
          {winners.length > 1 && (
            <div className="mt-2 flex items-center justify-center gap-2">
          <button onClick={() => step(-1)} aria-label="Previous winners" className="rounded-full p-1.5 text-white/85 hover:bg-white/10 hover:text-white">
            <Icon name="chevron-left" size={18} strokeWidth={2.2} />
          </button>
          <span className="text-[13px] font-bold tabular-nums text-white/80">
            {at + 1} of {winners.length}
          </span>
          <button onClick={() => step(1)} aria-label="Next winners" className="rounded-full p-1.5 text-white/85 hover:bg-white/10 hover:text-white">
            <Icon name="chevron-right" size={18} strokeWidth={2.2} />
          </button>
            </div>
          )}
        </div>
        <Crest house={w.house} className="mx-auto hidden h-[8.75rem] w-auto md:block" />
      </div>
    </section>
  );
}

/** The brand's orange, blue and lime bands across the banner's corners. */
function BannerBands() {
  return (
    <>
      <svg aria-hidden viewBox="0 0 1200 220" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="banner-glow" cx="0.14" cy="0.55" r="0.3">
            <stop offset="0" stopColor="#F6B81E" stopOpacity="0.28" />
            <stop offset="1" stopColor="#F6B81E" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1200" height="220" fill="url(#banner-glow)" />
      </svg>
      <svg aria-hidden viewBox="0 0 150 120" className="pointer-events-none absolute left-0 top-0 h-20 w-auto sm:h-28">
        <path d="M0 0 H150 L0 120 Z" fill="#FF8900" />
        <path d="M0 0 H70 L0 56 Z" fill="#006CF6" />
      </svg>
      <svg aria-hidden viewBox="0 0 260 160" className="pointer-events-none absolute bottom-0 right-0 hidden h-32 w-auto md:block lg:h-40">
        <path d="M260 0 L260 60 L70 160 L0 160 Z" fill="#B3F000" />
        <path d="M260 68 L260 100 L155 160 L100 160 Z" fill="#FF8900" />
        <path d="M260 108 L260 130 L210 160 L170 160 Z" fill="#006CF6" />
      </svg>
    </>
  );
}

function Sparks({ flip = false }: { flip?: boolean }) {
  return (
    <svg aria-hidden width="22" height="24" viewBox="0 0 22 24" className={`shrink-0 text-klutch-lime ${flip ? "-scale-x-100" : ""}`}>
      <path d="M4 4.5l8 3.5M2.5 12H13M4 19.5l8-3.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** A gold trophy in a laurel wreath, with confetti. */
function TrophyArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const cx = 100;
  const cy = 80;
  const r = 66;
  const leaves = Array.from({ length: 7 }, (_, k) => 112 + k * 18); // degrees round the left of the wreath
  const leaf = (deg: number, side: 1 | -1, k: number) => {
    const a = (side === 1 ? deg : 180 - deg) * (Math.PI / 180);
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    const turn = side === 1 ? deg + 90 - 28 : 90 - deg + 28;
    return <ellipse key={`${side}${k}`} cx={x} cy={y} rx="12" ry="5" transform={`rotate(${turn} ${x} ${y})`} />;
  };
  const confetti: [number, number, number, string][] = [
    [22, 26, 30, "#FF8900"],
    [178, 20, -24, "#B3F000"],
    [34, 120, 60, "#2F86FF"],
    [172, 112, -40, "#FF8900"],
    [60, 10, -12, "#F6B81E"],
    [146, 6, 40, "#2F86FF"],
    [192, 70, 16, "#F6B81E"],
    [8, 74, -30, "#B3F000"],
  ];
  return (
    <svg aria-hidden viewBox="0 0 200 160" className={className}>
      <defs>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE58A" />
          <stop offset="0.45" stopColor="#F6B81E" />
          <stop offset="1" stopColor="#C98500" />
        </linearGradient>
      </defs>
      {confetti.map(([x, y, rot, c]) => (
        <rect key={`${x}${y}`} x={x} y={y} width="9" height="4" rx="1" fill={c} transform={`rotate(${rot} ${x} ${y})`} />
      ))}
      <g fill="none" stroke="#E2B13C" strokeWidth="2.4" strokeLinecap="round">
        <path d={`M${cx - 20} ${cy + r - 4} A ${r} ${r} 0 0 1 ${cx + r * Math.cos((232 * Math.PI) / 180)} ${cy + r * Math.sin((232 * Math.PI) / 180)}`} />
        <path d={`M${cx + 20} ${cy + r - 4} A ${r} ${r} 0 0 0 ${cx + r * Math.cos((-52 * Math.PI) / 180)} ${cy + r * Math.sin((-52 * Math.PI) / 180)}`} />
      </g>
      <g fill="#E9B63B">
        {leaves.map((d, k) => leaf(d, 1, k))}
        {leaves.map((d, k) => leaf(d, -1, k))}
      </g>
      <g fill="none" stroke={`url(#${id}gold)`} strokeWidth="7" strokeLinecap="round">
        <path d="M72 40 C 52 40, 50 70, 76 74" />
        <path d="M128 40 C 148 40, 150 70, 124 74" />
      </g>
      <path d="M70 30 H130 V58 C130 80 116 96 100 96 C84 96 70 80 70 58 Z" fill={`url(#${id}gold)`} />
      <rect x="65" y="25" width="70" height="9" rx="3" fill="#FFD75E" />
      <path d="M78 36 C 76 56, 80 74, 92 86" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
      <path d="m100 48 3.6 7.3 8 1.2-5.8 5.6 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.8-5.6 8-1.2z" fill="#FFFFFF" fillOpacity="0.85" />
      <path d="M93 96 h14 l3 16 h-20 z" fill={`url(#${id}gold)`} />
      <rect x="80" y="111" width="40" height="9" rx="2" fill="#F6B81E" />
      <rect x="73" y="120" width="54" height="15" rx="2.5" fill="#7A4D00" />
      <rect x="88" y="124.5" width="24" height="6" rx="1" fill="#F6C343" />
    </svg>
  );
}

/** Whose colour is light enough to need dark ink (Bhaskara's yellow). */
const isLight = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
};

/** A house's shield in its colour; the school's emblem when JGS won. */
function Crest({ house, className = "" }: { house: string | null; className?: string }) {
  const fill = house ? houseHex(house) : "#FFFFFF";
  const ink = house ? (isLight(fill) ? "#3D2E00" : "#FFFFFF") : "#0B2550";
  return (
    <svg aria-hidden viewBox="0 0 120 140" className={className}>
      <path d="M60 4 L112 22 V64 C112 98 90 124 60 136 C30 124 8 98 8 64 V22 Z" fill={fill} stroke="#F6C343" strokeWidth="4" />
      <path d="M60 15 L101 29.5 V64 C101 92 84 113 60 124 C36 113 19 92 19 64 V29.5 Z" fill="none" stroke={ink} strokeOpacity="0.4" strokeWidth="2" />
      {house ? (
        <>
          {/* The houses are named for India's satellites: an orbiting atom. */}
          <g transform="translate(60 58)" fill="none" stroke={ink} strokeWidth="3.2">
            <ellipse rx="25" ry="9.5" />
            <ellipse rx="25" ry="9.5" transform="rotate(60)" />
            <ellipse rx="25" ry="9.5" transform="rotate(-60)" />
            <circle r="4.5" fill={ink} stroke="none" />
          </g>
          <text x="60" y="104" textAnchor="middle" fill={ink} style={{ font: "800 13px var(--font-sans), sans-serif" }}>
            {house}
          </text>
        </>
      ) : (
        <image href="/brand/jgs-emblem.png" x="24" y="46" width="72" height="42" />
      )}
    </svg>
  );
}

// ---------------- Inter-house tables ----------------

function CompletedTable({ played, isAdmin, onEdit }: { played: Contest[]; isAdmin: boolean; onEdit: (e: SchoolEvent) => void }) {
  if (played.length === 0) return <p className="p-5 text-[14.5px] text-muted">No inter-house results yet.{isAdmin ? " They come from the session sheet's Tournament Backend tab." : ""}</p>;
  const more = (c: Contest) =>
    ([c.places[2] && `Third: ${c.places[2]}`, c.places[3] && `fourth: ${c.places[3]}`, c.score && `final score ${c.score}`, c.date && shortDay(c.date), c.remarks].filter(Boolean) as string[])
      .join(", ")
      .replace(/^./, (x) => x.toUpperCase());
  const category = (c: Contest) => (
    <span className="inline-block whitespace-nowrap rounded-full bg-[#E8EEF9] px-2.5 py-1 text-[13px] font-bold text-[#2A3E66]">{c.category}</span>
  );
  const edit = (c: Contest) => isAdmin && c.event && <IconButton icon="edit" label={`Edit ${c.event.name}`} onClick={() => onEdit(c.event!)} />;
  return (
    <>
      {/* Phones: one card per contest. */}
      <ol className="divide-y divide-line sm:hidden">
        {played.map((c) => (
          <li key={c.id} className="px-4 py-4">
            <div className="flex items-center gap-3">
              <SportGlyph sport={c.sport} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-extrabold text-content">
                  {c.name} {category(c)}
                </div>
                {more(c) && <div className="mt-0.5 text-[13px] text-muted">{more(c)}</div>}
              </div>
              {edit(c)}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.places[0] ? <PlaceBox house={c.places[0]} first /> : <span className="text-[14px] text-muted">Winner to be recorded</span>}
              {c.places[1] && <PlaceBox house={c.places[1]} />}
            </div>
          </li>
        ))}
      </ol>
      <div className="scrollbar-thin hidden overflow-x-auto sm:block">
        <table className="w-full text-[15px]">
          <thead>
            <tr className="text-left text-[14px] text-content">
              <th className="w-11 py-3 pl-4 pr-1 font-bold">#</th>
              <th className="px-2 py-3 font-bold">Sport / event</th>
              <th className="px-2 py-3 font-bold">Category</th>
              <th className="px-2 py-3 font-bold">Winner</th>
              <th className="py-3 pl-2 pr-4 font-bold">Runner-up</th>
              {isAdmin && <th className="w-12 px-2 py-3" />}
            </tr>
          </thead>
          <tbody>
            {played.map((c, i) => (
              <tr key={c.id} className="border-t border-line align-middle">
                <td className="py-3 pl-4 pr-1">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-elevated text-[13.5px] font-black tabular-nums text-content">{i + 1}</span>
                </td>
                <td className="px-2 py-3">
                  <div className="flex items-center gap-2.5">
                    <SportGlyph sport={c.sport} size="sm" />
                    <div className="min-w-0">
                      <div className="font-extrabold text-content">{c.name}</div>
                      {more(c) && <div className="max-w-[13rem] text-[12.5px] leading-snug text-muted">{more(c)}</div>}
                    </div>
                  </div>
                </td>
                <td className="px-2 py-3">{category(c)}</td>
                <td className="px-2 py-3">{c.places[0] ? <PlaceBox house={c.places[0]} first /> : <span className="text-[14px] text-muted">To be recorded</span>}</td>
                <td className="py-3 pl-2 pr-4">{c.places[1] ? <PlaceBox house={c.places[1]} /> : <span className="text-faint">—</span>}</td>
                {isAdmin && <td className="px-2 py-3">{edit(c)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** A house's name in its tint, with a trophy for the winner or a medal for the runner-up. */
function PlaceBox({ house, first = false }: { house: string; first?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl py-1.5 pl-2.5 pr-3.5 text-[14.5px] font-extrabold ${houseTint(house)}`}>
      <Icon name={first ? "trophy" : "medal"} size={18} strokeWidth={2} className={first ? "text-[#B57A00]" : ""} />
      {house}
      <span className="sr-only">{first ? ", winner" : ", runner-up"}</span>
    </span>
  );
}

const RANK_STYLE = ["bg-[#FFE7A8] text-[#7A4D00]", "bg-[#E6ECF5] text-[#475573]", "bg-[#FFD9C2] text-[#8A3A0A]"];

function StandingsTable({ standings, isAdmin, fromEvents }: { standings: Standing[]; isAdmin: boolean; fromEvents: boolean }) {
  if (standings.length === 0) return <p className="p-5 text-[14.5px] text-muted">No houses set up yet.{isAdmin ? " Add them with Houses." : ""}</p>;
  return (
    <>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full text-[15px] tabular-nums">
          <thead>
            <tr className="text-left text-[14px] text-content">
              <th className="py-3 pl-3 pr-2 font-bold sm:pl-4">Rank</th>
              <th className="px-2 py-3 font-bold">House</th>
              {PLACES.map((p) => (
                <th key={p} className="px-1 py-3 text-center font-bold sm:px-1.5">
                  {p}
                </th>
              ))}
              <th className="py-3 pl-2 pr-3 text-right font-bold sm:pr-4">Points</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((st) => {
              const rank = standings.findIndex((x) => sameRank(x, st));
              const none = st.points === 0 && !st.places.some(Boolean);
              return (
                <tr key={st.house} className="border-t border-line">
                  <td className="py-2.5 pl-3 pr-2 sm:pl-4">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-[15px] font-black ${
                        none ? "bg-elevated text-muted" : (RANK_STYLE[rank] ?? "bg-elevated text-content")
                      }`}
                    >
                      {none ? "–" : rank + 1}
                    </span>
                  </td>
                  <td className="px-2 py-2.5">
                    <HousePill house={st.house} />
                  </td>
                  {st.places.map((n, k) => (
                    <td key={k} className={`px-1 py-2.5 text-center sm:px-1.5 ${k === 0 ? "text-[17px] font-black" : "font-bold"} ${n ? "text-content" : "text-faint"}`}>
                      {n}
                    </td>
                  ))}
                  <td className="py-2.5 pl-2 pr-3 text-right sm:pr-4">
                    <span className="inline-flex h-9 min-w-[2.75rem] items-center justify-center rounded-lg bg-klutch-navy-2 px-2.5 text-[17px] font-black text-white">{st.points}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-4 py-3 text-[12.5px] leading-snug text-muted">
        Points: {PLACE_POINTS[0]} for first place, {PLACE_POINTS[1]} for second, {PLACE_POINTS[2]} for third
        {fromEvents ? "; an event added here can set its own" : ""}. Level on points, more first places rank higher, then second, third and fourth. From
        the session sheet&rsquo;s Tournament Backend tab{fromEvents ? " and the events added here" : ""}.
      </p>
    </>
  );
}

// ---------------- What's coming ----------------

function UpcomingBar({ items, isAdmin, onEdit }: { items: Upcoming[]; isAdmin: boolean; onEdit: (e: SchoolEvent) => void }) {
  const [open, setOpen] = useState(false);
  const dated = items.filter((u) => u.date);
  const undated = items.filter((u) => !u.date);
  const next = dated[0] ?? null;
  // The sheet's undated contests, by sport: "Athletics: Juniors, Seniors".
  const bySport = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const u of undated) {
      const sport = u.sport ?? u.name;
      const rest = u.name.replace(`Inter-House ${sport}`, "").replace(/^,\s*/, "");
      m.set(sport, [...(m.get(sport) ?? []), ...(rest ? [rest] : [])]);
    }
    return [...m];
  }, [undated]);

  return (
    <section aria-label="Upcoming events" className="min-w-0 overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
      <div className="flex flex-col lg:flex-row">
        <div className="relative flex items-center gap-3 bg-klutch-navy px-6 py-4 text-white lg:pr-14 lg:[clip-path:polygon(0_0,100%_0,calc(100%-2rem)_100%,0_100%)]">
          <Icon name="calendar" size={26} strokeWidth={1.9} className="text-klutch-orange" />
          <span className="whitespace-nowrap text-[1.375rem] font-black italic leading-none">Upcoming Events</span>
          <span aria-hidden className="absolute inset-y-0 right-5 hidden w-1.5 -skew-x-[22deg] bg-klutch-orange lg:block" />
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-3 px-6 py-4">
          {next ? (
            <>
              <span className="inline-flex items-center gap-2.5 text-[16px] font-extrabold text-content">
                <SportGlyph sport={next.sport} size="xs" />
                {next.name}
              </span>
              <span aria-hidden className="hidden h-6 w-px bg-line sm:block" />
              <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-content">
                <Icon name="calendar" size={18} strokeWidth={2} className="text-muted" />
                {shortDay(next.date!)}
              </span>
              {next.venue && (
                <>
                  <span aria-hidden className="hidden h-6 w-px bg-line sm:block" />
                  <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-content">
                    <Icon name="map-pin" size={18} strokeWidth={2} className="text-muted" />
                    {next.venue}
                  </span>
                </>
              )}
              {isAdmin && next.event && <IconButton icon="edit" label={`Edit ${next.event.name}`} onClick={() => onEdit(next.event!)} />}
            </>
          ) : undated.length > 0 ? (
            <div className="min-w-0">
              <div className="text-[14px] font-extrabold text-content">
                Still to be played <span className="font-semibold text-muted">(dates to be announced)</span>
              </div>
              <ul className="mt-2 flex flex-wrap gap-2">
                {bySport.map(([sport, parts]) => (
                  <li key={sport} className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated/60 px-3 py-1.5 text-[14px]">
                    <SportGlyph sport={sport} size="xs" />
                    <span className="font-bold text-content">{sport}</span>
                    {parts.length > 0 && <span className="text-muted">{parts.join(", ")}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <span className="text-[15px] text-muted">Nothing scheduled yet.{isAdmin ? " Add an event with a future date to list it here." : ""}</span>
          )}

          {next && items.length > 1 && (
            <button
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl bg-klutch-orange px-5 text-[15px] font-extrabold text-klutch-navy transition-colors hover:bg-[#FF9A1F]"
            >
              {open ? "Hide schedule" : "View schedule"}
              <Icon name={open ? "chevron-down" : "arrow-right"} size={18} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {open && next && (
        <div className="scrollbar-thin overflow-x-auto border-t border-line">
          <table className="w-full text-[15px]">
            <thead>
              <tr className="text-left text-[14px] text-content">
                <th className="px-5 py-3 font-bold">Date</th>
                <th className="px-3 py-3 font-bold">Event</th>
                <th className="px-3 py-3 font-bold">Venue</th>
                <th className="px-3 py-3 font-bold">Sport</th>
                {isAdmin && <th className="px-5 py-3" />}
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.key} className="border-t border-line">
                  <td className="whitespace-nowrap px-5 py-3 font-semibold">{u.date ? shortDay(u.date) : <span className="text-muted">To be announced</span>}</td>
                  <td className="px-3 py-3 font-semibold text-content">{u.name}</td>
                  <td className="px-3 py-3">{u.venue ?? "—"}</td>
                  <td className="px-3 py-3">{sportPill(u.sport)}</td>
                  {isAdmin && <td className="px-5 py-3 text-right">{u.event && <IconButton icon="edit" label={`Edit ${u.event.name}`} onClick={() => onEdit(u.event!)} />}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------- Small pieces ----------------

const SPORT_GLYPH: Record<string, { icon: IconName; color: string }> = {
  basketball: { icon: "basketball", color: "#E8590C" },
  volleyball: { icon: "volleyball", color: "#006CF6" },
  badminton: { icon: "badminton", color: "#C2338F" },
  football: { icon: "football", color: "#237A2B" },
  athletics: { icon: "runner", color: "#C9502E" },
  kabaddi: { icon: "players", color: "#7C3AED" },
  handball: { icon: "handball", color: "#0E7C86" },
};

function SportGlyph({ sport, size = "md" }: { sport: string | null; size?: "xs" | "sm" | "md" }) {
  const g = SPORT_GLYPH[(sport ?? "").trim().toLowerCase()] ?? { icon: "trophy" as const, color: "#7C3AED" };
  if (size === "xs") return <Icon name={g.icon} size={20} strokeWidth={1.9} style={{ color: g.color }} className="shrink-0" />;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl border border-line ${size === "sm" ? "h-10 w-10" : "h-12 w-12"}`}>
      <Icon name={g.icon} size={size === "sm" ? 23 : 28} strokeWidth={1.7} style={{ color: g.color }} />
    </span>
  );
}

function ResultBox({ e }: { e: SchoolEvent }) {
  if (e.winner) {
    return (
      <div className="min-w-[12rem] rounded-xl bg-[#EEF8E5] px-4 py-2 text-[14.5px]">
        <div className="font-extrabold text-[#1F6B26]">Winner: {e.winner}</div>
        {e.runnerUp && <div className="text-content">Runner-up: {e.runnerUp}</div>}
      </div>
    );
  }
  if (e.result) return <Pill tone={e.result === "Winner" ? "green" : e.result === "Runner-up" ? "blue" : "grey"}>{e.result}</Pill>;
  return <span className="text-[14px] text-muted">Result to be recorded</span>;
}

// ---------------- Admin dialogs ----------------
const blank = (category: EventCategory, houses: string[]): EventInput => ({
  category,
  name: "",
  sport: null,
  date: todayISO(),
  endDate: null,
  classes: null,
  gender: null,
  venue: null,
  participants: null,
  winner: null,
  runnerUp: null,
  result: null,
  housePoints: Object.fromEntries(houses.map((h) => [h, 0])),
  notes: null,
});

function EventDialog({ event, defaultCategory, houses, onClose }: { event: SchoolEvent | null; defaultCategory: EventCategory; houses: string[]; onClose: () => void }) {
  const { addEvent, updateEvent, deleteEvent, toast } = useStore();
  const [form, setForm] = useState<EventInput>(() => {
    if (!event) return blank(defaultCategory, houses);
    const { id: _id, schoolId: _school, ...rest } = event;
    return rest;
  });
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof EventInput>(k: K, v: EventInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (v: string) => (v.trim() ? v.trim() : null);
  const isHouse = form.category === "Inter-House";

  async function save() {
    if (!form.name.trim()) return toast("Give the event a name.");
    if (form.endDate && form.endDate < form.date) return toast("The end date can't be before the start date.");
    setSaving(true);
    const clean: EventInput = {
      ...form,
      name: form.name.trim(),
      housePoints: isHouse ? Object.fromEntries(Object.entries(form.housePoints).filter(([, p]) => Number(p) > 0)) : {},
      result: form.category === "Interschool" ? form.result : null,
    };
    const ok = event ? await updateEvent(event.id, clean) : await addEvent(clean);
    setSaving(false);
    if (!ok) return;
    toast(event ? `${clean.name} saved` : `${clean.name} added`);
    onClose();
  }

  async function remove() {
    if (!event || !window.confirm(`Delete ${event.name}? This can't be undone.`)) return;
    if (await deleteEvent(event.id)) {
      toast(`${event.name} deleted`);
      onClose();
    }
  }

  return (
    <Modal onClose={onClose} className="max-w-2xl" label={event ? `Edit ${event.name}` : "Add an event"}>
      <ModalHeader title={event ? "Edit event" : "Add an event"} sub="Results show on the school's Tournaments & Events page." onClose={onClose} />
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Type">
          <select value={form.category} onChange={(e) => set("category", e.target.value as EventCategory)} className="k-field">
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {TAB_LABEL[c].replace(/s$/, "")}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Event name">
          <input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={120} placeholder="Inter-House Basketball" className="k-field" />
        </Field>
        <Field label="Sport">
          <input
            list="event-sports"
            value={form.sport ?? ""}
            onChange={(e) => set("sport", text(e.target.value))}
            maxLength={40}
            placeholder="Basketball"
            className="k-field"
          />
          <datalist id="event-sports">
            {[...SPORTS, "Athletics", "Cricket", "Kabaddi", "Kho-Kho", "Throwball", "Badminton", "Chess"].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label="Classes">
          <input value={form.classes ?? ""} onChange={(e) => set("classes", text(e.target.value))} maxLength={40} placeholder="9–10" className="k-field" />
        </Field>
        <Field label="Date">
          <input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} className="k-field" />
        </Field>
        <Field label="End date (if more than a day)">
          <input type="date" value={form.endDate ?? ""} onChange={(e) => set("endDate", e.target.value || null)} className="k-field" />
        </Field>
        <Field label="Boys or girls">
          <select value={form.gender ?? ""} onChange={(e) => set("gender", (e.target.value || null) as EventInput["gender"])} className="k-field">
            <option value="">Not set</option>
            <option>Boys</option>
            <option>Girls</option>
            <option>Mixed</option>
          </select>
        </Field>
        <Field label="Participants">
          <input
            type="number"
            min={0}
            value={form.participants ?? ""}
            onChange={(e) => set("participants", e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))))}
            className="k-field"
          />
        </Field>
        <Field label="Venue">
          <input value={form.venue ?? ""} onChange={(e) => set("venue", text(e.target.value))} maxLength={120} placeholder="JGS ground" className="k-field" />
        </Field>
        {form.category === "Interschool" && (
          <Field label="How JGS finished">
            <select value={form.result ?? ""} onChange={(e) => set("result", e.target.value || null)} className="k-field">
              <option value="">Not decided yet</option>
              {RESULTS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label={isHouse ? "Winning house" : "Winner"}>
          {isHouse && houses.length ? (
            <select value={form.winner ?? ""} onChange={(e) => set("winner", e.target.value || null)} className="k-field">
              <option value="">Not decided yet</option>
              {houses.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          ) : (
            <input value={form.winner ?? ""} onChange={(e) => set("winner", text(e.target.value))} maxLength={120} className="k-field" />
          )}
        </Field>
        <Field label="Runner-up">
          {isHouse && houses.length ? (
            <select value={form.runnerUp ?? ""} onChange={(e) => set("runnerUp", e.target.value || null)} className="k-field">
              <option value="">Not decided yet</option>
              {houses.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          ) : (
            <input value={form.runnerUp ?? ""} onChange={(e) => set("runnerUp", text(e.target.value))} maxLength={120} className="k-field" />
          )}
        </Field>
        {isHouse && houses.length > 0 && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-[14px] font-bold text-content">Points each house earned at this event</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {houses.map((h) => (
                <label key={h} className="block">
                  <span className="mb-1 block">
                    <HousePill house={h} />
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={form.housePoints[h] ?? 0}
                    onChange={(e) => set("housePoints", { ...form.housePoints, [h]: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                    className="k-field"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="sm:col-span-2">
          <Field label="Notes">
            <textarea value={form.notes ?? ""} onChange={(e) => set("notes", text(e.target.value))} maxLength={1000} rows={2} className="k-field" />
          </Field>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-4">
        {event ? (
          <button onClick={remove} className="inline-flex items-center gap-2 text-[14px] font-bold text-[#C42828] hover:underline">
            <Icon name="trash" size={16} /> Delete event
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton icon="save" onClick={save} disabled={saving}>
            {saving ? "Saving…" : event ? "Save" : "Add event"}
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

function HousesDialog({ houses, onClose }: { houses: string[]; onClose: () => void }) {
  const { setHouses, toast } = useStore();
  const [list, setList] = useState(houses.length ? houses : [""]);
  async function save() {
    const clean = [...new Set(list.map((h) => h.trim()).filter(Boolean))];
    if (!clean.length) return toast("Add at least one house.");
    if (await setHouses(clean)) {
      toast("Houses saved");
      onClose();
    }
  }
  return (
    <Modal onClose={onClose} className="max-w-md" label="Houses">
      <ModalHeader title="Houses" sub="The school's houses, for inter-house points." onClose={onClose} />
      <div className="space-y-2 px-6 py-5">
        {list.map((h, i) => (
          <div key={i} className="flex items-center gap-2">
            <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: houseHex(h) }} />
            <input
              value={h}
              onChange={(e) => setList(list.map((x, j) => (j === i ? e.target.value : x)))}
              maxLength={40}
              aria-label={`House ${i + 1}`}
              className="k-field"
            />
            <IconButton icon="trash" label={`Remove house ${i + 1}`} tone="danger" onClick={() => setList(list.filter((_, j) => j !== i))} />
          </div>
        ))}
        <button onClick={() => setList([...list, ""])} className="inline-flex items-center gap-1.5 text-[14px] font-bold text-accent">
          <Icon name="plus" size={16} /> Add a house
        </button>
        <p className="pt-2 text-[13px] text-muted">
          Renaming a house doesn&rsquo;t change points already recorded under its old name. Aryabhatta shows in red, Insat green, Rohini blue and
          Bhaskara yellow.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon="save" onClick={save}>
          Save houses
        </PrimaryButton>
      </div>
    </Modal>
  );
}
