"use client";

// Tournaments & Events (deck page 18): inter-house tournaments with the house
// standings, interschool events and other events. Inter-house results come
// from the session sheet's Tournament Backend tab (read every minute) and from
// events admins add here; the school and coaches view. Each house shows in its
// colour with its name (HousePill).

import { useMemo, useState } from "react";
import { useStore, type EventInput } from "@/lib/store";
import { shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { EVENT_CATEGORIES, SPORTS, type EventCategory, type HouseResult, type SchoolEvent, type Sport } from "@/lib/types";
import { Icon } from "@/components/icons";
import {
  BannerTitle,
  Card,
  Field,
  HousePill,
  houseHex,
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

const RESULTS = ["Winner", "Runner-up", "Third place", "Semi-finalist", "Participated"];
const PLACES = ["1st", "2nd", "3rd", "4th"] as const;

interface Standing {
  house: string;
  places: [number, number, number, number]; // firsts, seconds, thirds, fourths
  points: number; // from events added here with house points
}

/**
 * Every house's places across the sheet's results and the inter-house events,
 * ranked by points (when any were recorded), then firsts, seconds, thirds, fourths.
 */
function houseStandings(houses: string[], results: HouseResult[], events: SchoolEvent[]): Standing[] {
  const table = new Map<string, Standing>(houses.map((h) => [h, { house: h, places: [0, 0, 0, 0], points: 0 }]));
  const row = (house: string) => {
    if (!table.has(house)) table.set(house, { house, places: [0, 0, 0, 0], points: 0 });
    return table.get(house)!;
  };
  const place = (house: string | null, i: number) => {
    if (house) row(house).places[i] += 1;
  };
  for (const r of results) [r.winner, r.runnerUp, r.third, r.fourth].forEach(place);
  for (const e of events) {
    if (e.category !== "Inter-House") continue;
    place(e.winner, 0);
    place(e.runnerUp, 1);
    for (const [house, p] of Object.entries(e.housePoints)) row(house).points += Number(p) || 0;
  }
  return [...table.values()].sort(
    (a, b) => b.points - a.points || b.places[0] - a.places[0] || b.places[1] - a.places[1] || b.places[2] - a.places[2] || b.places[3] - a.places[3]
  );
}

const sameRank = (a: Standing, b: Standing) => a.points === b.points && a.places.every((n, i) => n === b.places[i]);
const contestName = (r: HouseResult) => [`Inter-House ${r.sport}`, [r.category, r.division].filter(Boolean).join(", ")].filter(Boolean).join(": ");

const sportPill = (sport: string | null) =>
  sport ? <Pill tone={(SPORTS as string[]).includes(sport) ? SPORT_PILL[sport as Sport] : "grey"}>{sport}</Pill> : <span className="text-muted">—</span>;

export default function Tournaments() {
  const { role, events, school, houseResults } = useStore();
  const isAdmin = role === "admin";
  const today = todayISO();
  const [tab, setTab] = useState<EventCategory>("Inter-House");
  const [editing, setEditing] = useState<SchoolEvent | "new" | null>(null);
  const [housesOpen, setHousesOpen] = useState(false);
  const houses = school?.houses ?? [];

  const inTab = useMemo(() => events.filter((e) => e.category === tab).sort((a, b) => b.date.localeCompare(a.date)), [events, tab]);
  const past = inTab.filter((e) => e.date <= today || e.winner || e.result);
  const upcoming = inTab.filter((e) => e.date > today && !e.winner && !e.result).sort((a, b) => a.date.localeCompare(b.date));
  const interschool = events.filter((e) => e.category === "Interschool");
  // The sheet's contests: played once a winner is in; the rest are still to play.
  const played = useMemo(
    () => houseResults.filter((r) => r.winner).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || (a.sheetRow ?? 0) - (b.sheetRow ?? 0)),
    [houseResults]
  );
  const toPlay = useMemo(
    () => houseResults.filter((r) => !r.winner).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.sheetRow ?? 0) - (b.sheetRow ?? 0)),
    [houseResults]
  );
  const standings = useMemo(() => houseStandings(houses, houseResults, events), [houses, houseResults, events]);
  const anyPoints = standings.some((s) => s.points > 0);
  const leader = standings[0] && (standings[0].points > 0 || standings[0].places.some(Boolean)) ? standings[0] : null;
  const tiedLeaders = leader ? standings.filter((s) => sameRank(s, leader)) : [];
  const participants = events.reduce((n, e) => n + (e.participants ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        icon="trophy"
        title="Tournaments & Events"
        sub="Plan, track and showcase school sports events and achievements."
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

      <TileRow cols={4}>
        <StatTile
          label="Total events"
          value={events.length + played.length}
          sub={
            [played.length && `${played.length} inter-house result${played.length === 1 ? "" : "s"} from the sheet`, participants && `${participants} participants`]
              .filter(Boolean)
              .join(", ") || undefined
          }
          icon="calendar"
          tone="blue"
        />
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
                ? tiedLeaders.map((s) => s.house).join(" and ")
                : `${leader.places[0]} win${leader.places[0] === 1 ? "" : "s"}, ${leader.places[1]} runner-up${anyPoints ? `, ${leader.points} points` : ""}`
          }
          icon="trophy"
          tone="green"
        />
        <StatTile label="Interschool wins" value={interschool.filter((e) => e.result === "Winner").length} icon="medal" tone="orange" />
        <StatTile label="Runner-up finishes" value={interschool.filter((e) => e.result === "Runner-up").length} icon="trophy" tone="blue" />
      </TileRow>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Event type" className="flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={tab === c}
              onClick={() => setTab(c)}
              className={`h-11 rounded-xl px-5 text-[15px] font-bold transition-colors ${
                tab === c ? "bg-klutch-blue text-white shadow-card" : "border border-line bg-surface text-content hover:border-klutch-blue"
              }`}
            >
              {TAB_LABEL[c]}
            </button>
          ))}
        </div>
        <span className="inline-flex h-11 items-center rounded-xl border border-line bg-surface px-4 text-[15px] font-bold text-content shadow-card">
          Academic year: {PROGRAMME.academicYear}
        </span>
      </div>

      <div className={`grid gap-6 ${tab === "Inter-House" ? "xl:grid-cols-[2fr_3fr]" : ""}`}>
        {tab === "Inter-House" && (
          <Card className="overflow-hidden">
            <BannerTitle>Inter-House Standings (Overall)</BannerTitle>
            {standings.length === 0 ? (
              <p className="p-5 text-[14.5px] text-muted">No houses set up yet.{isAdmin ? " Add them with Houses." : ""}</p>
            ) : (
              <>
                <div className="scrollbar-thin overflow-x-auto">
                  <table className="w-full text-[15px] tabular-nums">
                    <thead>
                      <tr className="text-left text-[14px] text-content">
                        <th className="px-5 py-3 font-bold">Rank</th>
                        <th className="px-3 py-3 font-bold">House</th>
                        {PLACES.map((p) => (
                          <th key={p} className="px-2 py-3 text-center font-bold">
                            {p}
                          </th>
                        ))}
                        {anyPoints && <th className="px-5 py-3 text-right font-bold">Points</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((st) => {
                        const rank = standings.findIndex((x) => sameRank(x, st));
                        const none = st.points === 0 && !st.places.some(Boolean);
                        return (
                          <tr key={st.house} className="border-t border-line">
                            <td className="px-5 py-2.5">
                              <span
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-[15px] font-black ${
                                  none
                                    ? "bg-elevated text-muted"
                                    : rank === 0
                                      ? "bg-[#FFE7A8] text-[#7A4D00]"
                                      : rank === 1
                                        ? "bg-[#E6ECF5] text-[#475573]"
                                        : rank === 2
                                          ? "bg-[#FFD9C2] text-[#8A3A0A]"
                                          : "bg-elevated text-content"
                                }`}
                              >
                                {none ? "–" : rank + 1}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <HousePill house={st.house} />
                            </td>
                            {st.places.map((n, k) => (
                              <td key={k} className={`px-2 py-2.5 text-center ${k === 0 ? "text-[18px] font-black" : "font-bold"} ${n ? "text-content" : "text-faint"}`}>
                                {n}
                              </td>
                            ))}
                            {anyPoints && <td className="px-5 py-2.5 text-right text-[18px] font-black">{st.points}</td>}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="border-t border-line px-5 py-3 text-[12.5px] text-muted">
                  {anyPoints ? "Ranked by points, then first places, then second, third and fourth." : "Ranked by first places, then second, third and fourth."} From
                  the session sheet&rsquo;s Tournament Backend tab{events.some((e) => e.category === "Inter-House") ? " and the events added here" : ""}.
                </p>
              </>
            )}
          </Card>
        )}

        <Card className="overflow-hidden">
          <BannerTitle icon="award">{tab === "Interschool" ? "Results" : "Recent Results"}</BannerTitle>
          {tab === "Inter-House" && played.length > 0 && (
            <ul className="divide-y divide-line border-b border-line">
              {played.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <SportGlyph sport={r.sport} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-extrabold text-content">{contestName(r)}</div>
                    <div className="text-[13.5px] text-muted">
                      {[r.date ? shortDay(r.date) : null, r.winnerScore && r.runnerUpScore ? `Final score ${r.winnerScore}–${r.runnerUpScore}` : null, r.remarks]
                        .filter(Boolean)
                        .join(" | ") || "From the session sheet"}
                    </div>
                  </div>
                  <Podium r={r} />
                </li>
              ))}
            </ul>
          )}
          {past.length === 0 && tab === "Inter-House" && played.length > 0 ? null : past.length === 0 ? (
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
      </div>

      <Card className="overflow-hidden">
        <BannerTitle icon="calendar">Upcoming Events</BannerTitle>
        {tab === "Inter-House" && toPlay.length > 0 && (
          <div className="border-b border-line px-5 py-4">
            <div className="mb-2 text-[14px] font-extrabold text-content">Still to be played, from the session sheet</div>
            <ul className="flex flex-wrap gap-2">
              {toPlay.map((r) => (
                <li key={r.id} className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated/60 px-3 py-1.5 text-[14px]">
                  <span className="font-bold text-content">
                    {r.sport}
                    {(r.category || r.division) && <span className="font-medium text-muted"> {[r.category, r.division].filter(Boolean).join(", ")}</span>}
                  </span>
                  <span className="text-[13px] text-muted">{r.date ? shortDay(r.date) : "Date to be set"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {upcoming.length === 0 && tab === "Inter-House" && toPlay.length > 0 ? null : upcoming.length === 0 ? (
          <p className="p-5 text-[14.5px] text-muted">Nothing scheduled.{isAdmin ? " Add an event with a future date to list it here." : ""}</p>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full text-[15px]">
              <thead>
                <tr className="text-left text-[14px] text-content">
                  <th className="px-5 py-3 font-bold">Date</th>
                  <th className="px-3 py-3 font-bold">Event</th>
                  <th className="px-3 py-3 font-bold">Classes</th>
                  <th className="px-3 py-3 font-bold">Sport</th>
                  {isAdmin && <th className="px-5 py-3" />}
                </tr>
              </thead>
              <tbody>
                {upcoming.map((e) => (
                  <tr key={e.id} className="border-t border-line">
                    <td className="whitespace-nowrap px-5 py-3 font-semibold">{shortDay(e.date)}</td>
                    <td className="px-3 py-3 font-semibold text-content">{e.name}</td>
                    <td className="px-3 py-3">{e.classes ?? "—"}</td>
                    <td className="px-3 py-3">{sportPill(e.sport)}</td>
                    {isAdmin && (
                      <td className="px-5 py-3 text-right">
                        <IconButton icon="edit" label={`Edit ${e.name}`} onClick={() => setEditing(e)} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <EventDialog event={editing === "new" ? null : editing} defaultCategory={tab} houses={houses} onClose={() => setEditing(null)} />}
      {housesOpen && <HousesDialog houses={houses} onClose={() => setHousesOpen(false)} />}
    </div>
  );
}

function SportGlyph({ sport }: { sport: string | null }) {
  const icon =
    sport === "Basketball" ? "basketball" : sport === "Volleyball" ? "volleyball" : sport === "Badminton" ? "badminton" : sport === "Football" ? "football" : "trophy";
  const color =
    sport === "Basketball" ? "#FF6E3B" : sport === "Volleyball" ? "#006CF6" : sport === "Badminton" ? "#C2338F" : sport === "Football" ? "#237A2B" : "#7C3AED";
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line">
      <Icon name={icon} size={28} strokeWidth={1.7} style={{ color }} />
    </span>
  );
}

/** First to fourth place, each house in its colour. */
function Podium({ r }: { r: HouseResult }) {
  const places = [r.winner, r.runnerUp, r.third, r.fourth];
  return (
    <ol className="grid min-w-[15rem] grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-1.5 rounded-xl bg-elevated px-3.5 py-2.5" aria-label="Places">
      {places.map((house, i) =>
        house ? (
          <li key={i} className="col-span-2 grid grid-cols-subgrid items-center">
            <span className={`text-[13px] font-extrabold ${i === 0 ? "text-[#7A4D00]" : "text-muted"}`}>{i === 0 ? "Winner" : PLACES[i]}</span>
            <span className="flex items-center gap-2">
              <HousePill house={house} size={i === 0 ? "lg" : "md"} />
              {i === 0 && r.winnerScore && <span className="text-[13px] font-bold tabular-nums text-content">{r.winnerScore}</span>}
              {i === 1 && r.runnerUpScore && <span className="text-[13px] font-bold tabular-nums text-content">{r.runnerUpScore}</span>}
            </span>
          </li>
        ) : null
      )}
    </ol>
  );
}

function ResultBox({ e }: { e: SchoolEvent }) {
  if (e.category === "Inter-House") {
    return (
      <div className="min-w-[12rem] space-y-1.5 rounded-xl bg-elevated px-4 py-2.5 text-[14px]">
        <div className="flex items-center gap-2 font-extrabold text-content">
          Winner: {e.winner ? <HousePill house={e.winner} /> : <span className="font-semibold text-muted">To be recorded</span>}
        </div>
        {e.runnerUp && (
          <div className="flex items-center gap-2 text-content">
            Runner-up: <HousePill house={e.runnerUp} />
          </div>
        )}
      </div>
    );
  }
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
