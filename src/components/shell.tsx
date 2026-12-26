"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, type StartupStatus } from "@/lib/store";
import { NAV, ROLE_LABEL, canOpen, homeFor, navItemFor, type ModuleKey, type NavItem } from "@/lib/nav";
import { PROGRAMME } from "@/lib/programme";
import { SCHOOL_SIGN_IN } from "@/lib/access";
import { attentionItems } from "@/lib/attention";
import { todayISO } from "@/lib/dates";
import type { Role } from "@/lib/types";
import { AuthFrame } from "./auth";
import { Icon, type IconName } from "./icons";
import { PrimaryButton, SecondaryButton, ToastHost } from "./ui";

import Connect from "@/modules/Connect";
import Dashboard from "@/modules/Dashboard";
import MyWeek from "@/modules/MyWeek";
import SessionTracking from "@/modules/SessionTracking";
import ClassAnalytics from "@/modules/ClassAnalytics";
import Assessments from "@/modules/Assessments";
import CoachesInfo from "@/modules/CoachesInfo";
import Tournaments from "@/modules/Tournaments";
import Curriculum from "@/modules/Curriculum";
import SessionManagement from "@/modules/SessionManagement";
import CoachAttendance from "@/modules/CoachAttendance";
import CoachAnalytics from "@/modules/CoachAnalytics";
import CoachOnboarding from "@/modules/CoachOnboarding";
import UserManagement from "@/modules/UserManagement";

function ModuleView({ m, role }: { m: ModuleKey; role: Role }) {
  switch (m) {
    case "connect":
      return <Connect />;
    case "dashboard":
      return role === "coach" ? <MyWeek /> : <Dashboard />;
    case "tracking":
      return <SessionTracking />;
    case "classes":
      return <ClassAnalytics />;
    case "assessments":
      return <Assessments />;
    case "coach-info":
      return <CoachesInfo />;
    case "tournaments":
      return <Tournaments />;
    case "curriculum":
      return <Curriculum />;
    case "sessions":
      return <SessionManagement />;
    case "attendance":
      return <CoachAttendance />;
    case "coach-analytics":
      return <CoachAnalytics />;
    case "onboarding":
      return <CoachOnboarding />;
    case "team-access":
      return <UserManagement />;
  }
}

export default function Shell() {
  const { status, role, active, setActive, signOut } = useStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (status === "choose") return <ViewChooser />;
  if (status !== "ready") return <StartupScreen status={status} onSignOut={signOut} />;

  // Each view opens on its home page; a view switch can leave the last page
  // open for a role that can't see it.
  const shown = active && canOpen(role, active) ? active : homeFor(role);
  const item = navItemFor(role, shown);
  const go = (m: ModuleKey) => {
    setActive(m);
    setSidebarOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar role={role} active={shown} onGo={go} open={sidebarOpen} />
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-klutch-navy/60 [@media(min-width:900px)]:hidden" onClick={() => setSidebarOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenu={() => setSidebarOpen((v) => !v)} onGo={go} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {item?.tabs && <PageTabs item={item} active={shown} onGo={go} />}
          <div key={`${role}-${shown}`} className="animate-fade-up">
            <ModuleView m={shown} role={role} />
          </div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 px-4 pb-5 text-[12.5px] text-muted sm:px-6 lg:px-8">
          <span>
            KLUTCH SportsEd, {PROGRAMME.displayName}
          </span>
          <span>{ROLE_LABEL[role]} view</span>
        </footer>
      </div>

      <ToastHost />
    </div>
  );
}

// ---------------- Sidebar ----------------
function Sidebar({ role, active, onGo, open }: { role: Role; active: ModuleKey; onGo: (m: ModuleKey) => void; open: boolean }) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 flex w-[17rem] flex-col overflow-hidden bg-klutch-navy text-white transition-transform duration-300 ease-brand-out [@media(min-width:900px)]:sticky [@media(min-width:900px)]:top-0 [@media(min-width:900px)]:h-screen [@media(min-width:900px)]:translate-x-0 ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="px-4 pb-5 pt-5 shorter:pb-3 shorter:pt-3">
        <Image
          src="/brand/logo-k.png"
          alt="KLUTCH SportsEd"
          width={84}
          height={90}
          priority
          className="ml-[4.25rem] h-[104px] w-auto short:ml-[5rem] short:h-[76px] shorter:ml-[5.6rem] shorter:h-[60px]"
        />
        <div className="mt-2.5 text-center text-[15.5px] font-extrabold tracking-[0.005em] shorter:mt-1 shorter:text-[14px]">
          <span className="text-klutch-orange">SPORTS</span>
          <span className="text-white">.</span>
          <span className="text-[#2F86FF]">STRUCTURE</span>
          <span className="text-white">.</span>
          <span className="text-klutch-lime">SCIENCE</span>
        </div>
      </div>
      <div className="mx-6 border-t border-white/30" />

      <nav aria-label="Main" className="scrollbar-thin relative z-10 shrink overflow-y-auto px-4 pb-4 pt-4 shorter:pb-2 shorter:pt-2">
        {NAV[role].map((group, gi) => (
          <ul key={gi} className={gi ? "mt-6" : ""}>
            {group.map((item) => {
              // The open page's entry gets the deck's orange marker.
              const isActive = navItemFor(role, active)?.key === item.key;
              return (
                <li key={item.key} className="mb-1.5 shorter:mb-1">
                  <button
                    onClick={() => onGo(item.key)}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex w-full items-center gap-4 rounded-lg py-3 pl-7 pr-2 text-left text-[17.5px] leading-snug transition-colors short:py-2.5 shorter:py-1.5 ${
                      isActive
                        ? "font-bold text-white before:absolute before:bottom-1 before:left-0 before:top-1 before:w-[7px] before:rounded-[3px] before:bg-klutch-orange"
                        : "text-white/90 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon name={item.icon} size={23} strokeWidth={1.6} className="shrink-0" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>
      <div className="mx-6 border-t border-white/30" />

      <SidebarArt />
    </aside>
  );
}

// The deck's athletes and swooshes at the foot of the sidebar. One drawing,
// so it scales as a whole into whatever height the menu leaves: full size on
// tall screens, smaller on short laptop screens, never hidden. It hugs the
// bottom-right corner; the lime band runs on past the left so it still meets
// the edge when the drawing shrinks.
function SidebarArt() {
  return (
    <div aria-hidden className="pointer-events-none relative mt-auto min-h-[7.5rem] max-h-[16.75rem] flex-1">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 -28 272 268" preserveAspectRatio="xMaxYMax meet">
        <path d="M-120 242 L0 226 C 90 214, 200 150, 272 60 L 272 82 C 205 170, 100 236, 0 240 L-120 245 Z" fill="#B3F000" />
        <path d="M70 240 C 160 212, 232 150, 272 96 L 272 124 C 236 175, 172 226, 108 240 Z" fill="#006CF6" />
        <path d="M128 240 C 196 212, 246 170, 272 136 L 272 160 C 248 192, 206 226, 160 240 Z" fill="#FF8900" />
        <image href="/brand/athlete-orange.svg" x="12" y="96" width="78" height="120" preserveAspectRatio="xMinYMax meet" />
        <image href="/brand/athlete-blue.svg" x="104" y="56" width="92" height="112" preserveAspectRatio="xMinYMax meet" />
        <image href="/brand/athlete-lime.svg" x="168" y="-24" width="94" height="112" preserveAspectRatio="xMinYMax meet" />
      </svg>
    </div>
  );
}

// The pages that sit under one menu entry, as tabs along the top.
function PageTabs({ item, active, onGo }: { item: NavItem; active: ModuleKey; onGo: (m: ModuleKey) => void }) {
  return (
    <div role="tablist" aria-label={item.label} className="-mt-1 mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {item.tabs!.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={on}
            onClick={() => onGo(t.key)}
            className={`relative shrink-0 px-4 pb-3 pt-2 text-[15.5px] font-bold transition-colors ${
              on
                ? "text-content after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-full after:bg-klutch-orange"
                : "text-muted hover:text-content"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

// The deck's three brand bands sweeping up through the header.
function HeaderSwoosh() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 300 88"
      preserveAspectRatio="xMinYMax slice"
      className="pointer-events-none absolute bottom-0 right-[25%] hidden h-full w-[19rem] lg:block"
    >
      <path d="M2 88 C 26 52, 62 20, 112 0" fill="none" stroke="#FF8A00" strokeWidth="15" />
      <path d="M30 88 C 56 52, 94 20, 148 0" fill="none" stroke="#0A6CF5" strokeWidth="17" />
      <path d="M76 88 C 108 50, 168 16, 292 0" fill="none" stroke="#B6F000" strokeWidth="24" />
    </svg>
  );
}

// ---------------- Header ----------------
function Header({ onMenu, onGo }: { onMenu: () => void; onGo: (m: ModuleKey) => void }) {
  const { role, actualRole, setRole, setActive, openAccess, adminSignIn, userEmail, switchView, signOut, coachName, currentCoachId, sessions, requests } = useStore();
  const who = role === "admin" ? "ADMIN" : role === "school" ? PROGRAMME.shortName : coachName(currentCoachId);
  const today = todayISO();
  const pending = requests.filter((r) => r.status === "Pending").length;
  const items = useMemo(
    () => (role === "admin" ? attentionItems(sessions, today, coachName, pending) : []),
    [role, sessions, today, coachName, pending]
  );

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center gap-3 overflow-hidden bg-klutch-navy px-4 text-white sm:px-6 lg:h-[88px] lg:px-8">
      <HeaderSwoosh />
      <button onClick={onMenu} className="relative rounded-lg p-2 text-white hover:bg-white/10 [@media(min-width:900px)]:hidden" aria-label="Open the menu">
        <Icon name="menu" size={24} />
      </button>
      <div className="relative min-w-0 flex-1 truncate text-[1.6rem] font-extrabold tracking-[-0.005em] sm:text-[2rem] lg:text-[2.4rem]">KLUTCH SportsEd</div>

      <div className="relative flex items-center gap-2 sm:gap-4">
        {role === "admin" && <Bell items={items} onGo={onGo} />}
        <span className="hidden h-12 w-px bg-white/70 sm:block" />
        <AccountMenu
          who={who}
          openAccess={openAccess}
          adminSignIn={adminSignIn}
          signedInAs={userEmail}
          canPreview={!openAccess && actualRole === "admin"}
          role={role}
          onPreview={(r) => {
            setRole(r);
            setActive(null);
          }}
          onSwitch={switchView}
          onSignOut={signOut}
        />
      </div>
    </header>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function Bell({ items, onGo }: { items: ReturnType<typeof attentionItems>; onGo: (m: ModuleKey) => void }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={items.length ? `${items.length} things need attention` : "Nothing needs attention"}
        aria-expanded={open}
        className="relative rounded-full p-2 hover:bg-white/10"
      >
        <Icon name="bell" size={26} strokeWidth={1.8} />
        {items.length > 0 && (
          <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-klutch-orange px-1 text-[11px] font-bold text-white">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed right-4 top-[72px] z-50 w-[22rem] lg:top-[84px] max-w-[calc(100vw-2rem)] rounded-2xl bg-surface p-2 text-content shadow-modal">
          <div className="px-3 pb-1 pt-2 text-[15px] font-extrabold">Needs attention</div>
          {items.length === 0 && <p className="px-3 py-3 text-[14px] text-muted">Nothing waiting. Every due session is recorded.</p>}
          {items.map((i) => (
            <button
              key={i.key}
              onClick={() => {
                setOpen(false);
                onGo(i.go);
              }}
              className="block w-full rounded-xl px-3 py-2.5 text-left hover:bg-elevated"
            >
              <span className="block text-[14px] font-bold">{i.title}</span>
              <span className="mt-0.5 block text-[13px] text-muted">{i.body}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AccountMenu({
  who,
  openAccess,
  adminSignIn,
  signedInAs,
  canPreview,
  role,
  onPreview,
  onSwitch,
  onSignOut,
}: {
  who: string;
  openAccess: boolean;
  adminSignIn: boolean;
  signedInAs: string | null;
  canPreview: boolean;
  role: Role;
  onPreview: (r: Role) => void;
  onSwitch: () => void;
  onSignOut: () => void;
}) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full bg-white/[0.07] py-1 pl-1 pr-1.5 hover:bg-white/[0.13]"
      >
        <span className="flex h-[50px] w-[50px] items-center justify-center rounded-full border-[2.5px] border-white bg-klutch-navy">
          <span className="flex h-[38px] w-[38px] items-center justify-center overflow-hidden rounded-full bg-white text-klutch-navy">
            {role === "school" ? (
              // The school's own emblem stands in for the avatar in its view.
              // eslint-disable-next-line @next/next/no-img-element -- a small fixed asset
              <img src="/brand/jgs-emblem.png" alt="" width={30} height={18} className="w-[30px]" />
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden fill="currentColor">
                <circle cx="12" cy="8" r="4.2" />
                <path d="M4 20.5c0-4.2 3.6-7 8-7s8 2.8 8 7z" />
              </svg>
            )}
          </span>
        </span>
        <span className="hidden max-w-[11rem] truncate rounded-full bg-[#0A2147] px-4 py-1.5 text-[16.5px] font-bold sm:block">{who}</span>
      </button>
      {open && (
        <div className="fixed right-4 top-[72px] z-50 w-64 lg:top-[84px] rounded-2xl bg-surface p-2 text-content shadow-modal">
          <div className="px-3 pb-2 pt-2 text-[13px] text-muted">
            Viewing as <span className="font-bold text-content">{who}</span>
          </div>
          {canPreview &&
            (["admin", "school", "coach"] as Role[]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setOpen(false);
                  onPreview(r);
                }}
                aria-pressed={role === r}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[14px] font-semibold hover:bg-elevated"
              >
                Preview the {ROLE_LABEL[r].toLowerCase()} view
                {role === r && <Icon name="check" size={16} className="text-accent" />}
              </button>
            ))}
          {openAccess && signedInAs && (
            <p className="mx-1 mb-1 truncate rounded-xl bg-elevated px-3 py-2 text-[12.5px] text-content" title={signedInAs}>
              Signed in as <span className="font-semibold">{signedInAs}</span>
            </p>
          )}
          {openAccess && !signedInAs && (
            <p className="mx-1 mb-1 rounded-xl bg-[#FFF0DC] px-3 py-2 text-[12.5px] leading-snug text-[#7A4100]">
              {SCHOOL_SIGN_IN
                ? "The coach views open with the link and only show data. The school view needs the school’s sign-in, and the admin view the KLUTCH admin sign-in."
                : adminSignIn
                  ? "The school and coach views open with the link and only show data. The admin view needs the KLUTCH admin sign-in."
                  : "Sign-in is off for the pilot. Anyone with the link can open any view."}
            </p>
          )}
          {openAccess ? (
            <>
              <button
                onClick={() => {
                  setOpen(false);
                  onSwitch();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] font-semibold hover:bg-elevated"
              >
                <Icon name="refresh" size={16} /> Switch view
              </button>
              {signedInAs && (
                <button
                  onClick={onSignOut}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] font-semibold hover:bg-elevated"
                >
                  <Icon name="log-out" size={16} /> Sign out
                </button>
              )}
            </>
          ) : (
            <button
              onClick={onSignOut}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] font-semibold hover:bg-elevated"
            >
              <Icon name="log-out" size={16} /> Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- Start screens ----------------
// Each device picks who is using it (remembered until "Switch view"). The
// coach views open for anyone with the link and only show data; the school
// view needs the school's account (or an admin) and the admin view a signed-in
// KLUTCH admin (src/lib/access.ts).
function ViewChooser() {
  const { chooseView, coaches, userEmail, signedInRole } = useStore();
  const [coachOpen, setCoachOpen] = useState(false);
  const active = coaches.filter((c) => c.status === "Active");
  return (
    <AuthFrame>
      <h2 className="text-[1.2rem] font-bold text-[#08153F]">Select Your Access</h2>
      <div className="mt-3 space-y-3 short:lg:space-y-2">
        <AccessCard
          tone="blue"
          icon="gear"
          title="KLUTCH Admin"
          body="Manage overall programme, data, users, coaches and school operations."
          note={signedInRole === "admin" ? `Signed in as ${userEmail}` : undefined}
          onClick={() => chooseView("admin")}
        />
        <AccessCard
          tone="orange"
          icon="school"
          title="School Access"
          body={PROGRAMME.displayName}
          note={signedInRole === "school" ? `Signed in as ${userEmail}` : undefined}
          onClick={() => chooseView("school")}
        />
        <div>
          <AccessCard
            tone="green"
            icon="whistle"
            title="Coach Access"
            body="View your sessions, schedule and attendance."
            expanded={coachOpen}
            onClick={() => setCoachOpen((v) => !v)}
          />
          {/* Coaches open their own view by name, without an account. */}
          <div id="coach-names" hidden={!coachOpen}>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {active.map((c) => (
                <button
                  key={c.id}
                  onClick={() => chooseView("coach", c.id)}
                  className="rounded-xl border border-[#CFE3BD] px-3 py-2 text-left text-[15px] font-bold text-[#08153F] transition-colors hover:border-[#5E9E2E] hover:bg-[#F3FAEC]"
                >
                  {c.name}
                  {c.sport && <span className="block text-[12.5px] font-medium text-[#4A5A7D]">{c.sport}</span>}
                </button>
              ))}
              {active.length === 0 && <p className="col-span-2 text-[14px] text-[#4A5A7D]">No coaches yet. The admin adds them.</p>}
            </div>
          </div>
        </div>
      </div>
    </AuthFrame>
  );
}

const ACCESS_TONE = {
  blue: { card: "border-l-[#1C62DB] bg-[#EBF3FF] hover:bg-[#DFECFF]", icon: "bg-[#D5E6FF] text-[#1257D0]" },
  orange: { card: "border-l-[#F0701F] bg-[#FFF2E8] hover:bg-[#FFE9D9]", icon: "bg-[#FFE4D1] text-[#D9560B]" },
  green: { card: "border-l-[#6DB33A] bg-[#F1F9EA] hover:bg-[#E7F4DC]", icon: "bg-[#DFF0D0] text-[#4C8F1F]" },
} as const;

function AccessCard({
  tone,
  icon,
  title,
  body,
  note,
  expanded,
  onClick,
}: {
  tone: keyof typeof ACCESS_TONE;
  icon: IconName;
  title: string;
  body: string;
  note?: string;
  /** Set when the card opens a list below it instead of leaving the page. */
  expanded?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-expanded={expanded}
      aria-controls={expanded === undefined ? undefined : "coach-names"}
      className={`flex min-h-[5.25rem] w-full items-center gap-4 rounded-xl border-l-[6px] py-2.5 pl-4 pr-4 text-left shadow-[0_2px_8px_-3px_rgba(11,37,80,0.18)] transition-colors sm:gap-6 sm:pl-5 short:lg:min-h-[4.5rem] short:lg:py-1.5 ${ACCESS_TONE[tone].card}`}
    >
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl sm:w-[4.25rem] ${ACCESS_TONE[tone].icon}`}>
        <Icon name={icon} size={36} strokeWidth={1.6} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-snug text-[#08153F]">{title}</span>
        <span className="block text-[14px] leading-snug text-[#2F3D60]">{body}</span>
        {note && <span className="block truncate text-[12.5px] font-semibold leading-snug text-[#2F3D60]">{note}</span>}
      </span>
      <Icon name={expanded ? "chevron-down" : "chevron-right"} size={24} strokeWidth={2.4} className="shrink-0 text-[#08153F]" />
    </button>
  );
}

// Shown until the data has loaded, so nobody sees empty tables first; and in
// place of the app if it can't load.
function StartupScreen({ status, onSignOut }: { status: Exclude<StartupStatus, "ready" | "choose">; onSignOut: () => void }) {
  const { openAccess } = useStore();
  const message = {
    "no-profile": ["This account isn’t set up yet", "Ask a KLUTCH admin to invite you again."],
    "no-programme": ["The programme isn’t loaded yet", "Load the JGS timetable and sessions with scripts/seed-jgs.ts."],
    error: ["Couldn’t load the dashboard", "Check your connection, then try again."],
  } as const;
  return (
    <AuthFrame>
      {status === "loading" ? (
        <p role="status" className="flex items-center gap-2 text-[15px] text-muted">
          <span className="h-2.5 w-2.5 animate-pulse-dot rounded-full bg-klutch-blue motion-reduce:animate-none" />
          Loading the dashboard…
        </p>
      ) : (
        <div role="alert">
          <h2 className="text-xl font-extrabold text-content">{message[status][0]}</h2>
          <p className="mt-2 text-[15px] text-muted">{message[status][1]}</p>
          <div className="mt-5 flex gap-2">
            {status !== "no-profile" && <PrimaryButton onClick={() => window.location.reload()}>Try again</PrimaryButton>}
            {!openAccess && (
              <SecondaryButton icon="log-out" onClick={onSignOut}>
                Sign out
              </SecondaryButton>
            )}
          </div>
        </div>
      )}
    </AuthFrame>
  );
}
