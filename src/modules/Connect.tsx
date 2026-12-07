"use client";

// KLUTCH Connect: the school's sports newsletter, the first page in the menu.
// The copy is KLUTCH's (src/lib/connect.ts); three stories open as full
// articles, two link to the Tournaments & Events and Coaches pages, and the
// rest are information only. Three things come live from the dashboard:
// how many class sections the fitness assessment has reached, the coaches'
// photos, and the next event's date once the sheet or the events page has one.
// No statistics strip and no second masthead: the newsletter's nameplate is
// the page's only heading.

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { ARTICLES, CONNECT, type Photo, type Story, type StoryArt } from "@/lib/connect";
import { canOpen, type ModuleKey } from "@/lib/nav";
import { monthLabel, todayISO } from "@/lib/dates";
import { assessmentNames } from "@/lib/assessment-model";
import type { Coach } from "@/lib/types";
import { Icon } from "@/components/icons";
import { facePhoto } from "@/components/ui";
import { teamInOrder } from "./shared";

const fullDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

export default function Connect() {
  const { role, setActive, coaches, assessments, houseResults, events } = useStore();
  const [reading, setReading] = useState<string | null>(null);
  const returnTo = useRef(0);
  const article = ARTICLES.find((a) => a.id === reading);

  // Back from an article lands where the reader left the newsletter.
  useLayoutEffect(() => {
    window.scrollTo({ top: reading ? 0 : returnTo.current });
  }, [reading]);
  const read = (id: string) => {
    returnTo.current = window.scrollY;
    setReading(id);
  };

  // A link shows only in a view that can open its page (coaches don't see the Coaches page).
  const go = (page: ModuleKey) => (canOpen(role, page) ? () => setActive(page) : undefined);

  const progress = useMemo(() => {
    const name = assessmentNames(assessments)[0];
    if (!name) return null;
    const rows = assessments.filter((a) => a.assessment === name);
    return { done: rows.filter((r) => r.completed).length, total: rows.length };
  }, [assessments]);

  const team = useMemo(() => teamInOrder(coaches).filter((c) => c.status === "Active" && c.photoUrl), [coaches]);

  const nextDate = useMemo(() => {
    const today = todayISO();
    const sport = CONNECT.next.sport.toLowerCase();
    const dates = [
      ...houseResults.filter((r) => r.sport.toLowerCase() === sport && !r.winner && r.date && r.date >= today).map((r) => r.date!),
      ...events.filter((e) => e.category === "Inter-House" && (e.sport ?? "").toLowerCase() === sport && !e.winner && e.date >= today).map((e) => e.date),
    ].sort();
    return dates[0] ?? null;
  }, [houseResults, events]);

  if (article) return <Article story={article} onBack={() => setReading(null)} />;

  return (
    <div className="mx-auto max-w-[96rem] space-y-5">
      {!CONNECT.published && role === "admin" && <DraftNote />}
      <Masthead />

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <CoverCard story={CONNECT.cover} onRead={() => read(CONNECT.cover.id)} />
        <PrideCard story={CONNECT.pride} onRead={() => read(CONNECT.pride.id)} />
      </div>

      <div className="grid gap-5 2xl:grid-cols-2">
        <FeatureCard story={CONNECT.founders} action={{ label: "Read story", onClick: () => read(CONNECT.founders.id) }} />
        <FeatureCard
          story={CONNECT.team}
          picture={CONNECT.team.photo ? undefined : team.length ? <TeamPhotos team={team} /> : undefined}
          action={go(CONNECT.team.link.page) && { label: CONNECT.team.link.label, onClick: go(CONNECT.team.link.page)! }}
        />
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {CONNECT.updates.map((s) => (
          <UpdateCard key={s.id} story={s} onLink={s.link ? go(s.link.page) : undefined}>
            {s.id === "assessments" && progress && progress.total > 0 && <Progress done={progress.done} total={progress.total} />}
          </UpdateCard>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {CONNECT.more.map((s, i) => (
          <MoreCard key={s.id} story={s} tone={i}>
            {s.id === "voice" && CONNECT.quotes.length > 0 && (
              <div className="mt-3 space-y-3">
                {CONNECT.quotes.map((q) => (
                  <figure key={q.text} className="border-l-[3px] border-klutch-orange pl-3">
                    <blockquote className="font-serif text-[15.5px] italic leading-snug text-content">&ldquo;{q.text}&rdquo;</blockquote>
                    <figcaption className="mt-1 text-[12.5px] font-semibold text-muted">{q.by}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </MoreCard>
        ))}
      </div>

      <NextBar title={CONNECT.next.title} date={nextDate} />
    </div>
  );
}

// ---------------- The nameplate ----------------

function Masthead() {
  // Kept slim so the cover story's headline shows on first load, laptops and phones alike.
  return (
    <header className="rounded-2xl border border-line/80 bg-surface px-4 py-3 shadow-card sm:px-6 sm:py-3.5">
      {/* Below laptop width: the title on its own line, then the tagline with the month beside it. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-5">
        <div className="basis-full xl:basis-auto">
          <h1 className="w-fit font-serif text-[1.875rem] font-extrabold italic leading-none tracking-[-0.03em] sm:text-[2.375rem]">
            <span className="text-klutch-navy">KLUTCH</span> <span className="text-klutch-orange">Connect</span>
            <span aria-hidden className="mt-1.5 block h-[2px] w-full rounded-full bg-gradient-to-r from-klutch-orange via-klutch-orange/70 to-transparent" />
          </h1>
        </div>
        <span aria-hidden className="hidden h-10 w-px bg-line xl:block" />
        <p className="font-serif text-[12px] font-semibold uppercase leading-[1.5] tracking-[0.1em] text-klutch-navy-2 sm:tracking-[0.18em]">
          The sports newsletter
          <span className="block text-muted">{CONNECT.edition}</span>
        </p>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#C9DBF7] bg-[#F1F6FF] px-3 py-1 text-[14px] font-extrabold text-klutch-navy sm:px-3.5 sm:py-1.5 sm:text-[15px]">
          <Icon name="calendar" size={16} strokeWidth={2} className="hidden sm:block" />
          <time dateTime={CONNECT.month}>{CONNECT.shortMonth}</time>
        </span>
      </div>

      <div className="mt-2.5 flex items-center gap-4 border-t border-line pt-2.5">
        <span className="hidden w-fit shrink-0 -skew-x-[14deg] bg-klutch-navy-2 px-3 py-1 2xl:inline-flex">
          <span className="skew-x-[14deg] whitespace-nowrap font-serif text-[12px] font-bold uppercase tracking-[0.14em] text-white">In this edition</span>
        </span>
        {/* Always one line: swiped sideways on phones and tablets, and it fits from laptop width up. */}
        <ul aria-label="In this edition" className="-mx-4 flex min-w-0 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 xl:mx-0 xl:flex-wrap xl:gap-y-1.5 xl:overflow-visible xl:px-0">
          {CONNECT.highlights.map((h, i) => (
            <li key={h.text} className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 text-[14px] font-semibold text-content ${i ? "border-l border-line" : "pl-0"}`}>
              <Icon name={h.icon} size={18} strokeWidth={1.9} className="shrink-0 text-[#E07800]" />
              {h.text}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}

function DraftNote() {
  return (
    <div role="note" className="flex items-start gap-3 rounded-2xl border border-[#FFD7A8] bg-[#FFF4E5] px-4 py-3 text-[14px] leading-snug text-[#7A4100]">
      <Icon name="eye-off" size={18} className="mt-0.5 shrink-0" />
      <p>
        <strong>Draft: only KLUTCH admins see this edition.</strong> Before it goes to the school and the coaches, confirm that the photographs and any
        quotes are authentic and approved, and confirm the advisor&rsquo;s appointment and honorary role, the founders&rsquo; credentials, the assessment
        status and the athletics date.
      </p>
    </div>
  );
}

// ---------------- Cards ----------------

/** The small orange tag above a feature's headline. */
function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-block w-fit rounded-[5px] bg-klutch-orange px-2.5 py-1 text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-klutch-navy">{children}</span>;
}

function ReadLink({ label, onClick, light = false }: { label: string; onClick: () => void; light?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`group mt-5 inline-flex w-fit items-center gap-2 border-b-2 pb-1 text-[16px] font-extrabold transition-colors ${
        light ? "border-klutch-lime text-white hover:text-klutch-lime" : "border-klutch-orange text-accent hover:text-klutch-blue-hover"
      }`}
    >
      {label}
      <Icon name="arrow-right" size={18} strokeWidth={2.2} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </button>
  );
}

function CoverCard({ story, onRead }: { story: Story; onRead: () => void }) {
  return (
    // The photograph runs across the top: it is a landscape one, and a side-by-side box would cut off the student or the coach.
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-klutch-navy text-white shadow-card">
      {/* Capped to a share of the screen, so the headline is in view without scrolling. */}
      <Picture story={story} className="aspect-[16/9] max-h-[32vh] min-h-[9rem] border-b-[5px] border-klutch-orange sm:aspect-[2/1] md:aspect-[16/7]" />
      <div className="flex flex-1 flex-col px-6 py-6 sm:px-8">
        <div>
          <Tag>{story.kicker}</Tag>
          <h2 className="mt-3.5 text-balance font-serif text-[2rem] font-bold leading-[1.06] tracking-[-0.01em] sm:text-[2.5rem] xl:text-[2.25rem] 2xl:text-[2.5rem]">{story.title}</h2>
          <span aria-hidden className="mt-4 block h-1 w-14 rounded-full bg-klutch-lime" />
          <p className="mt-4 max-w-[34rem] font-serif text-[1.125rem] leading-[1.5] text-white/90">{story.summary}</p>
          <ReadLink label="Read story" onClick={onRead} light />
        </div>
      </div>
    </article>
  );
}

function PrideCard({ story, onRead }: { story: Story; onRead: () => void }) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card sm:flex-row xl:flex-col">
      <Picture story={story} className="min-h-[12rem] sm:w-[38%] sm:min-h-0 xl:min-h-[10.5rem] xl:w-auto" />
      <div className="flex flex-1 flex-col px-6 py-6">
        <Tag>{story.kicker}</Tag>
        <h2 className="mt-3 text-balance font-serif text-[1.5rem] font-bold leading-[1.14] tracking-[-0.005em] text-klutch-navy">{story.title}</h2>
        <p className="mt-3 text-[15px] leading-[1.5] text-content">{story.summary}</p>
        <div className="mt-4 flex w-fit items-center gap-2 rounded-xl border border-[#F3D58A] bg-[#FFF8E1] px-3 py-2 text-[13.5px] font-bold leading-tight text-[#5C4100]">
          <Laurel />
          <span className="text-balance text-center">Appointed {CONNECT.prideBadge.honour}</span>
          <Laurel flip />
        </div>
        <ReadLink label="Read story" onClick={onRead} />
      </div>
    </article>
  );
}

function UpdateCard({ story, onLink, children }: { story: Story; onLink?: () => void; children?: React.ReactNode }) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
      <Picture story={story} className="aspect-[16/8]" />
      <div className="flex flex-1 flex-col p-5">
        <span aria-hidden className="block h-1 w-8 rounded-full bg-klutch-orange" />
        <p className="mt-3 text-[13px] font-semibold text-muted">{story.kicker}</p>
        <h3 className="mt-1 text-balance font-serif text-[1.3125rem] font-bold leading-[1.16] text-klutch-navy">{story.title}</h3>
        <p className="mt-2 text-[14.5px] leading-[1.5] text-content">{story.summary}</p>
        {children}
        {onLink && story.link && <ReadLink label={story.link.label} onClick={onLink} />}
      </div>
    </article>
  );
}

/** How far the fitness assessment has reached, from the session sheet. */
function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="mt-4 rounded-xl bg-elevated px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
        <span className="font-semibold text-content">Class sections assessed so far</span>
        <span className="font-extrabold tabular-nums text-content">
          {done} of {total}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-content/10" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Class sections assessed">
        <div className="h-full rounded-full bg-klutch-blue" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </div>
  );
}

function FeatureCard({ story, picture, action }: { story: Story; picture?: React.ReactNode; action?: { label: string; onClick: () => void } | undefined }) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card md:flex-row">
      {picture ?? <Picture story={story} className="min-h-[13rem] md:w-[42%] md:min-h-[17rem]" />}
      <div className="flex flex-1 flex-col justify-center px-6 py-6">
        <Tag>{story.kicker}</Tag>
        <h2 className="mt-3 text-balance font-serif text-[1.625rem] font-bold leading-[1.12] tracking-[-0.005em] text-klutch-navy">{story.title}</h2>
        <span aria-hidden className="mt-3.5 block h-1 w-12 rounded-full bg-klutch-orange" />
        <p className="mt-3.5 text-[15px] leading-[1.5] text-content">{story.summary}</p>
        {action && <ReadLink label={action.label} onClick={action.onClick} />}
      </div>
    </article>
  );
}

/** The coaches' own photos, until a team photograph is added. */
function TeamPhotos({ team }: { team: Coach[] }) {
  const shown = team.slice(0, 4);
  const cols = shown.length === 3 ? "grid-cols-3" : shown.length === 1 ? "grid-cols-1" : "grid-cols-2";
  return (
    <div className={`grid min-h-[13rem] gap-0.5 bg-surface md:w-[42%] md:min-h-[17rem] ${cols}`}>
      {shown.map((c) => (
        <figure key={c.id} className="relative min-h-[6.5rem] overflow-hidden bg-elevated">
          {/* eslint-disable-next-line @next/next/no-img-element -- the coaches' fixed face photos */}
          <img src={facePhoto(c.photoUrl!)} alt={c.name} width={256} height={256} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-klutch-navy/85 to-transparent px-2.5 pb-1.5 pt-5 text-[13px] font-bold text-white">
            {c.name}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

const MORE_TONE = ["bg-[#FFE9D6] text-[#A84A00]", "bg-[#E3EEFF] text-[#0050C8]", "bg-[#E4F4D8] text-[#1F6B26]"];

function MoreCard({ story, tone, children }: { story: Story; tone: number; children?: React.ReactNode }) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
      <Picture story={story} className="aspect-[16/7]" />
      <div className="flex flex-1 gap-4 p-5">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${MORE_TONE[tone % MORE_TONE.length]}`}>
          <Icon name={story.icon ?? "star"} size={24} strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-muted">{story.kicker}</p>
          <h3 className="mt-1 text-balance font-serif text-[1.3125rem] font-bold leading-[1.16] text-klutch-navy">{story.title}</h3>
          <p className="mt-2 text-[14.5px] leading-[1.5] text-content">{story.summary}</p>
          {children}
        </div>
      </div>
    </article>
  );
}

function NextBar({ title, date }: { title: string; date: string | null }) {
  return (
    <section aria-label="What's next" className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card sm:flex-row">
      <div className="relative flex items-center bg-klutch-navy px-6 py-4 sm:pr-14 sm:[clip-path:polygon(0_0,100%_0,calc(100%-2rem)_100%,0_100%)]">
        <span className="font-serif text-[1.75rem] font-extrabold italic leading-none text-white">What&rsquo;s next?</span>
        <span aria-hidden className="absolute inset-y-0 right-5 hidden w-1.5 -skew-x-[22deg] bg-klutch-orange sm:block" />
      </div>
      <div className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-3 px-6 py-4">
        <span className="inline-flex items-center gap-2 text-[14px] font-extrabold uppercase tracking-[0.05em] text-content">
          <Icon name="trophy" size={22} strokeWidth={1.9} className="text-[#E07800]" />
          Upcoming event
        </span>
        <span aria-hidden className="hidden h-7 w-px bg-line sm:block" />
        <span className="font-serif text-[1.375rem] font-bold leading-tight text-klutch-navy">{title}</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#E3EEFF] px-4 py-2 text-[15px] font-bold text-klutch-navy lg:ml-auto">
          <Icon name="calendar" size={18} strokeWidth={2} />
          {date ? <time dateTime={date}>{fullDate(date)}</time> : "Date to be announced"}
        </span>
      </div>
    </section>
  );
}

// ---------------- A full article ----------------

function Article({ story, onBack }: { story: Story; onBack: () => void }) {
  return (
    <article className="mx-auto max-w-[54rem]">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-[15px] font-bold text-accent hover:underline">
        <Icon name="chevron-left" size={18} strokeWidth={2.2} />
        Back to KLUTCH Connect
      </button>
      <div className="mt-4 overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
        <Picture story={story} className="aspect-[21/9]" />
        <div className="px-6 py-8 sm:px-12 sm:py-11">
          <Tag>{story.kicker}</Tag>
          <h1 className="mt-4 text-balance font-serif text-[2.125rem] font-bold leading-[1.08] tracking-[-0.015em] text-klutch-navy sm:text-[2.75rem]">{story.title}</h1>
          <p className="mt-4 max-w-[62ch] font-serif text-[1.3125rem] italic leading-[1.45] text-muted">{story.summary}</p>
          <span aria-hidden className="mt-7 block h-px bg-line" />
          <div className="mt-7 max-w-[64ch] space-y-5 font-serif text-[1.1875rem] leading-[1.72] text-content">
            {story.article?.paragraphs.map((p) => <p key={p.slice(0, 32)}>{p}</p>)}
          </div>
          {story.article?.gallery && <Gallery photos={story.article.gallery} />}
          {story.article?.closing && (
            <p className="mt-8 max-w-[60ch] border-l-4 border-klutch-orange pl-5 font-serif text-[1.4375rem] font-bold italic leading-snug text-klutch-navy">
              {story.article.closing}
            </p>
          )}
          {story.id === CONNECT.founders.id && <Founders />}
        </div>
      </div>
      <p className="mt-4 text-[13px] text-muted">
        KLUTCH Connect, {CONNECT.edition}, {monthLabel(CONNECT.month)}
      </p>
    </article>
  );
}

const FOUNDER_TONE = ["bg-klutch-orange text-klutch-navy", "bg-klutch-blue text-white", "bg-klutch-lime text-klutch-navy"];
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Founders() {
  return (
    <section className="mt-11 border-t border-line pt-8">
      <h2 className="font-serif text-[1.75rem] font-bold text-klutch-navy">Meet the founders</h2>
      <div className="mt-5 grid gap-6 md:grid-cols-3">
        {CONNECT.founderBios.map((f, i) => (
          <div key={f.name}>
            <span aria-hidden className={`flex h-12 w-12 items-center justify-center rounded-full text-[16px] font-black ${FOUNDER_TONE[i % 3]}`}>
              {initials(f.name)}
            </span>
            <h3 className="mt-3 text-[17px] font-extrabold text-content">{f.name}</h3>
            <p className="mt-1.5 text-[15px] leading-[1.55] text-content">{f.bio}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------------- Pictures ----------------

/** More of the story's photographs, after the text: tall tiles, and two columns for a landscape one. */
function Gallery({ photos }: { photos: Photo[] }) {
  // Beside tall tiles a landscape one takes the row's height; on its own it keeps 16:9.
  const mixed = photos.some((p) => !p.wide);
  return (
    <div className="mt-9 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
      {photos.map((p) => (
        <div
          key={p.src}
          className={`relative overflow-hidden rounded-xl bg-elevated ${p.wide ? `col-span-2 aspect-[16/9] ${mixed ? "sm:aspect-auto" : ""}` : "aspect-[3/4]"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- KLUTCH's own photographs, any size */}
          <img src={p.src} alt={p.alt} loading="lazy" style={{ objectPosition: p.position }} className="absolute inset-0 h-full w-full object-cover" />
        </div>
      ))}
    </div>
  );
}

/** The story's approved photograph (or portraits side by side), or the artwork drawn for it until there is one. */
function Picture({ story, className = "" }: { story: Story; className?: string }) {
  return (
    <div className={`relative min-w-0 overflow-hidden bg-elevated ${className}`}>
      {story.portraits?.length ? (
        <div className="absolute inset-0 grid gap-0.5 bg-surface" style={{ gridTemplateColumns: `repeat(${story.portraits.length}, minmax(0, 1fr))` }}>
          {story.portraits.map((p) => (
            <div key={p.src} className="relative overflow-hidden bg-elevated">
              {/* eslint-disable-next-line @next/next/no-img-element -- KLUTCH's own photographs, any size */}
              <img src={p.src} alt={p.alt} loading="lazy" style={{ objectPosition: p.position }} className="absolute inset-0 h-full w-full object-cover" />
            </div>
          ))}
        </div>
      ) : story.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- KLUTCH's own photographs, any size
        <img
          src={story.photo.src}
          alt={story.photo.alt}
          loading="lazy"
          style={{ objectPosition: story.photo.position }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <Art kind={story.art} />
      )}
    </div>
  );
}

function Laurel({ flip = false }: { flip?: boolean }) {
  return (
    <svg aria-hidden width="16" height="26" viewBox="0 0 16 26" className={`shrink-0 text-[#C99100] ${flip ? "-scale-x-100" : ""}`} fill="currentColor">
      <path d="M12 25C5 21 2.5 14 4 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      {[5, 9.5, 14, 18.5].map((y, i) => (
        <ellipse key={y} cx={4.2 + i * 0.9} cy={y} rx="3.2" ry="1.5" transform={`rotate(${-50 + i * 12} ${4.2 + i * 0.9} ${y})`} />
      ))}
    </svg>
  );
}

const TROPHY_PATHS = (
  <>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
    <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" />
    <path d="M9 20h6M12 14v6" />
  </>
);

/**
 * Brand artwork for a story, drawn to fill whatever box it's given. Each
 * subject sits in the middle (x 100–300, y 45–215 of 400 by 260), which shows
 * in tall and wide boxes alike; the background runs to the edges.
 */
function Art({ kind }: { kind: StoryArt }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg aria-hidden viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      {kind === "pet" && (
        <>
          <defs>
            <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#D6E6FF" />
              <stop offset="1" stopColor="#F3F7FF" />
            </linearGradient>
          </defs>
          <rect width="400" height="260" fill={`url(#${id}sky)`} />
          <path d="M-20 252 C 120 238, 260 196, 420 116 L 420 138 C 270 214, 130 254, -20 266Z" fill="#B3F000" />
          <path d="M60 266 C 200 244, 320 200, 420 156 L420 178 C 330 218, 220 256, 110 266Z" fill="#006CF6" />
          <path d="M150 266 C 260 248, 350 218, 420 192 L420 212 C 360 236, 290 258, 210 266Z" fill="#FF8900" />
          <image href="/brand/athlete-orange.svg" x="110" y="96" width="74" height="114" preserveAspectRatio="xMidYMax meet" />
          <image href="/brand/athlete-blue.svg" x="156" y="62" width="86" height="106" preserveAspectRatio="xMidYMax meet" />
          <image href="/brand/athlete-lime.svg" x="210" y="40" width="80" height="96" preserveAspectRatio="xMidYMax meet" />
        </>
      )}
      {kind === "advisor" && (
        <>
          <rect width="400" height="260" fill="#0B2550" />
          <g fill="none" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="2.5">
            <rect x="150" y="-10" width="100" height="128" />
            <circle cx="200" cy="118" r="34" />
            <path d="M40 -10 V56 A160 160 0 0 0 360 56 V-10" />
            <path d="M-10 236 H410" />
          </g>
          <circle cx="226" cy="150" r="50" fill="#FF8900" />
          <g fill="none" stroke="#0B2550" strokeWidth="3.5" strokeLinecap="round">
            <path d="M176 150h100M226 100v100M193 115c15 15 15 55 0 70M259 115c-15 15-15 55 0 70" />
          </g>
        </>
      )}
      {kind === "track" && (
        <>
          <rect width="400" height="260" fill="#C9502E" />
          <path d="M-20 92 C 120 40, 280 40, 420 92 L420 -10 L-20 -10Z" fill="#3E9B4F" />
          <g fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="3">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <path key={i} d={`M-20 ${92 + i * 26} C 120 ${40 + i * 26}, 280 ${40 + i * 26}, 420 ${92 + i * 26}`} />
            ))}
          </g>
          <text x="200" y="196" textAnchor="middle" fill="#FFFFFF" stroke="#C9502E" strokeWidth="10" paintOrder="stroke" style={{ font: "italic 900 54px var(--font-sans), sans-serif" }}>
            600 m
          </text>
        </>
      )}
      {kind === "houses" && (
        <>
          <rect width="400" height="260" fill="#0B2550" />
          {["#E02424", "#2E9B3B", "#1D6CF0", "#F5C400"].map((c, i) => (
            <path key={c} d={`M${-70 + i * 112} 260 L${30 + i * 112} 260 L${190 + i * 112} 0 L${90 + i * 112} 0Z`} fill={c} />
          ))}
          <circle cx="200" cy="130" r="56" fill="#FFFFFF" />
          <g transform="translate(164 94) scale(3)" fill="none" stroke="#0B2550" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {TROPHY_PATHS}
          </g>
        </>
      )}
      {kind === "academy" && (
        <>
          <defs>
            <linearGradient id={`${id}court`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FF9A1F" />
              <stop offset="1" stopColor="#E8590C" />
            </linearGradient>
          </defs>
          <rect width="400" height="260" fill={`url(#${id}court)`} />
          <g fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <rect x="192" y="44" width="108" height="72" rx="4" />
            <rect x="228" y="72" width="36" height="28" />
            <ellipse cx="246" cy="120" rx="26" ry="6" />
            <path d="M222 122 l8 40 M270 122 l-8 40 M234 125 l3 37 M258 125 l-3 37 M229 162 h34 M226 142 h40" />
            <circle cx="140" cy="180" r="30" />
            <path d="M110 180h60M140 150v60M118 159c10 10 10 32 0 42M162 159c-10 10-10 32 0 42" />
            <path d="M160 152 C 176 100, 204 88, 234 108" strokeDasharray="2 10" />
          </g>
        </>
      )}
      {kind === "founders" && (
        <>
          <rect width="400" height="260" fill="#011835" />
          <g style={{ mixBlendMode: "screen" }}>
            <circle cx="166" cy="106" r="62" fill="#FF8900" fillOpacity="0.92" />
            <circle cx="234" cy="106" r="62" fill="#006CF6" fillOpacity="0.9" />
            <circle cx="200" cy="164" r="62" fill="#B3F000" fillOpacity="0.85" />
          </g>
          <g style={{ font: "900 23px var(--font-sans), sans-serif" }} fill="#011835" textAnchor="middle">
            {CONNECT.founderBios.slice(0, 3).map((f, i) => (
              <text key={f.name} x={[146, 254, 200][i]} y={[98, 98, 202][i]}>
                {initials(f.name)}
              </text>
            ))}
          </g>
        </>
      )}
      {kind === "team" && (
        <>
          <rect width="400" height="260" fill="#E4F4D8" />
          <g transform="translate(164 94) scale(3)" fill="none" stroke="#1F6B26" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 8h8v3a5 5 0 0 1-5 5 5 5 0 0 1-5-5V8Z" />
            <path d="M13 10 4 7" />
          </g>
        </>
      )}
      {kind === "signage" && (
        <>
          <rect width="400" height="260" fill="#EEF5FF" />
          <rect y="222" width="400" height="38" fill="#D5E3F7" />
          <rect x="196" y="128" width="8" height="100" fill="#8C97AB" />
          <rect x="128" y="50" width="144" height="82" rx="12" fill="#0B2550" />
          <rect x="146" y="68" width="84" height="10" rx="5" fill="#B3F000" />
          <rect x="146" y="88" width="108" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.8" />
          <rect x="146" y="104" width="74" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.8" />
        </>
      )}
      {kind === "stage" && (
        <>
          <defs>
            {[
              ["o", "#FF8900"],
              ["b", "#2F86FF"],
              ["l", "#B3F000"],
            ].map(([k, c]) => (
              <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={c} stopOpacity="0.9" />
                <stop offset="1" stopColor={c} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          <rect width="400" height="260" fill="#011835" />
          <path d="M138 30 L84 226 L192 226Z" fill={`url(#${id}o)`} />
          <path d="M200 30 L146 226 L254 226Z" fill={`url(#${id}b)`} />
          <path d="M262 30 L208 226 L316 226Z" fill={`url(#${id}l)`} />
          <ellipse cx="200" cy="244" rx="250" ry="34" fill="#12306A" />
          <rect x="110" y="22" width="180" height="6" rx="3" fill="#8C97AB" />
          {[138, 200, 262].map((x) => (
            <circle key={x} cx={x} cy="36" r="9" fill="#FFFFFF" />
          ))}
        </>
      )}
      {kind === "voice" && (
        <>
          <rect width="400" height="260" fill="#E3EEFF" />
          <path d="M108 50 h120 a16 16 0 0 1 16 16 v58 a16 16 0 0 1 -16 16 h-84 l-26 24 v-24 h-10 a16 16 0 0 1 -16 -16 v-58 a16 16 0 0 1 16 -16Z" fill="#0B2550" />
          <text x="128" y="144" fill="#FFFFFF" style={{ font: "700 100px var(--font-serif), Georgia, serif" }}>
            &ldquo;
          </text>
          <path d="M206 120 h80 a14 14 0 0 1 14 14 v40 a14 14 0 0 1 -14 14 h-10 v20 l-22 -20 h-48 a14 14 0 0 1 -14 -14 v-40 a14 14 0 0 1 14 -14Z" fill="#006CF6" />
          {[226, 246, 266].map((x) => (
            <circle key={x} cx={x} cy="154" r="5" fill="#FFFFFF" />
          ))}
        </>
      )}
    </svg>
  );
}
