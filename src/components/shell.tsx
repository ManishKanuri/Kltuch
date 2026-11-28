"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, type StartupStatus } from "@/lib/store";
import { NAV, ROLE_LABEL, canOpen, type ModuleKey } from "@/lib/nav";
import { PROGRAMME } from "@/lib/programme";
import { attentionItems } from "@/lib/attention";
import { todayISO } from "@/lib/dates";
import type { Role } from "@/lib/types";
import { Icon } from "./icons";
import { PrimaryButton, SecondaryButton, ToastHost } from "./ui";

import Dashboard from "@/modules/Dashboard";
import MyWeek from "@/modules/MyWeek";
import SessionTracking from "@/modules/SessionTracking";
import ClassAnalytics from "@/modules/ClassAnalytics";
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
    case "dashboard":
      return role === "coach" ? <MyWeek /> : <Dashboard />;
    case "tracking":
      return <SessionTracking />;
    case "classes":
      return <ClassAnalytics />;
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

  // A view switch can leave the last page open for a role that can't see it.
  const shown = canOpen(role, active) ? active : "dashboard";
  const go = (m: ModuleKey) => {
    setActive(m);
    setSidebarOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar role={role} active={shown} onGo={go} open={sidebarOpen} />
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-klutch-navy/60 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenu={() => setSidebarOpen((v) => !v)} onGo={go} />
        <main key={`${role}-${shown}`} className="animate-fade-up min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <ModuleView m={shown} role={role} />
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
      className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col overflow-hidden bg-klutch-navy text-white transition-transform duration-300 ease-brand-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="px-6 pb-4 pt-5">
        <Image src="/brand/logo-k.png" alt="KLUTCH SportsEd" width={84} height={90} priority className="h-[90px] w-auto" />
        <div className="mt-2 text-[14.5px] font-extrabold tracking-[0.01em]">
          <span className="text-klutch-orange">SPORTS</span>
          <span className="text-white">.</span>
          <span className="text-[#2F86FF]">STRUCTURE</span>
          <span className="text-white">.</span>
          <span className="text-klutch-lime">SCIENCE</span>
        </div>
      </div>
      <div className="mx-6 border-t border-white/15" />

      <nav aria-label="Main" className="scrollbar-thin relative z-10 flex-1 overflow-y-auto px-4 pb-4 pt-4">
        {NAV[role].map((group, gi) => (
          <ul key={gi} className={gi ? "mt-6" : ""}>
            {group.map((item) => {
              const isActive = active === item.key;
              // Admins get the deck's blue pill; the school and coach views its
              // orange marker, so an admin previewing them can tell at a glance.
              const style =
                role === "admin"
                  ? isActive
                    ? "bg-klutch-blue font-bold text-white"
                    : "text-white/90 hover:bg-white/[0.07]"
                  : isActive
                    ? "bg-white/[0.08] font-bold text-white before:absolute before:-left-4 before:top-1 before:h-[calc(100%-0.5rem)] before:w-1.5 before:rounded-r-md before:bg-klutch-orange"
                    : "text-white/90 hover:bg-white/[0.07]";
              return (
                <li key={item.key} className="mb-1">
                  <button
                    onClick={() => onGo(item.key)}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex w-full items-center gap-3.5 rounded-lg px-3 py-2.5 text-left text-[16px] transition-colors ${style}`}
                  >
                    <Icon name={item.icon} size={22} strokeWidth={1.7} className="shrink-0" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>

      <SidebarArt />
    </aside>
  );
}

// The deck's athletes and swooshes at the foot of the sidebar. Decorative,
// and hidden on short screens so the menu keeps its room.
function SidebarArt() {
  return (
    <div aria-hidden className="pointer-events-none relative h-44 shrink-0 [@media(max-height:760px)]:hidden">
      <svg className="absolute bottom-0 right-0 h-full w-full" viewBox="0 0 272 176" preserveAspectRatio="none">
        <path d="M120 176 C 190 150, 240 90, 272 20 L 272 40 C 245 105, 200 160, 150 176 Z" fill="#B3F000" />
        <path d="M160 176 C 215 150, 250 105, 272 62 L 272 84 C 252 125, 225 160, 190 176 Z" fill="#006CF6" />
        <path d="M196 176 C 235 156, 258 128, 272 104 L 272 122 C 260 145, 242 164, 220 176 Z" fill="#FF8900" />
      </svg>
      <img src="/brand/athlete-orange.svg" alt="" className="absolute bottom-1 left-4 h-24 w-auto" />
      <img src="/brand/athlete-blue.svg" alt="" className="absolute bottom-6 left-[5.5rem] h-24 w-auto" />
      <img src="/brand/athlete-lime.svg" alt="" className="absolute bottom-16 left-[9.5rem] h-24 w-auto" />
    </div>
  );
}

// ---------------- Header ----------------
function Header({ onMenu, onGo }: { onMenu: () => void; onGo: (m: ModuleKey) => void }) {
  const { role, actualRole, setRole, setActive, openAccess, switchView, signOut, coachName, currentCoachId, sessions, requests } = useStore();
  const who = role === "admin" ? "ADMIN" : role === "school" ? PROGRAMME.shortName : coachName(currentCoachId);
  const today = todayISO();
  const pending = requests.filter((r) => r.status === "Pending").length;
  const items = useMemo(
    () => (role === "admin" ? attentionItems(sessions, today, coachName, pending) : []),
    [role, sessions, today, coachName, pending]
  );

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center gap-3 overflow-hidden bg-klutch-navy px-4 text-white sm:px-6 lg:px-8">
      <img
        src="/brand/swoosh.svg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute -top-2 right-[12%] hidden h-[110%] w-auto md:block lg:right-[16%]"
      />
      <button onClick={onMenu} className="relative rounded-lg p-2 text-white hover:bg-white/10 lg:hidden" aria-label="Open the menu">
        <Icon name="menu" size={24} />
      </button>
      <div className="relative min-w-0 flex-1 truncate text-[1.5rem] font-black tracking-[-0.01em] sm:text-[1.875rem]">KLUTCH SportsEd</div>

      <div className="relative flex items-center gap-2 sm:gap-4">
        {role === "admin" && <Bell items={items} onGo={onGo} />}
        <span className="hidden h-10 w-px bg-white/25 sm:block" />
        <AccountMenu
          who={who}
          openAccess={openAccess}
          canPreview={!openAccess && actualRole === "admin"}
          role={role}
          onPreview={(r) => {
            setRole(r);
            setActive("dashboard");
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
        <div className="fixed right-4 top-[72px] z-50 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-surface p-2 text-content shadow-modal">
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
  canPreview,
  role,
  onPreview,
  onSwitch,
  onSignOut,
}: {
  who: string;
  openAccess: boolean;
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
        className="flex items-center gap-2 rounded-full bg-white/[0.08] py-1 pl-1 pr-4 hover:bg-white/[0.14]"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-klutch-navy-2">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden fill="currentColor">
            <circle cx="12" cy="8" r="4.2" />
            <path d="M4 20.5c0-4.2 3.6-7 8-7s8 2.8 8 7z" />
          </svg>
        </span>
        <span className="hidden max-w-[11rem] truncate text-[16px] font-semibold sm:block">{who}</span>
      </button>
      {open && (
        <div className="fixed right-4 top-[72px] z-50 w-64 rounded-2xl bg-surface p-2 text-content shadow-modal">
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
          {openAccess && (
            <p className="mx-1 mb-1 rounded-xl bg-[#FFF0DC] px-3 py-2 text-[12.5px] leading-snug text-[#7A4100]">
              Sign-in is off for the pilot. Anyone with the link can open any view.
            </p>
          )}
          {openAccess ? (
            <button
              onClick={() => {
                setOpen(false);
                onSwitch();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] font-semibold hover:bg-elevated"
            >
              <Icon name="refresh" size={16} /> Switch view
            </button>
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
// With sign-in off, each device picks who is using it (remembered until
// "Switch view"). This is a convenience, not security: anyone can pick any view.
function ViewChooser() {
  const { chooseView, coaches } = useStore();
  const active = coaches.filter((c) => c.status === "Active");
  return (
    <StartFrame>
      <h1 className="text-[2rem] font-black leading-tight tracking-[-0.02em] text-content">Who&rsquo;s using the dashboard?</h1>
      <p className="mt-1.5 text-[15px] text-muted">{PROGRAMME.displayName}, PET programme for Classes 8–12.</p>

      <div className="mt-6 space-y-3">
        <ChoiceButton
          icon="settings"
          title="KLUTCH admin"
          body="See and change everything: sessions, coaches, attendance, tournaments."
          onClick={() => chooseView("admin")}
        />
        <ChoiceButton
          icon="school"
          title={PROGRAMME.displayName}
          body="View the programme: delivery, curriculum, tournaments and coaches."
          onClick={() => chooseView("school")}
        />
        <div className="rounded-2xl border border-line p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E4F4D8] text-[#1F6B26]">
              <Icon name="whistle" size={22} />
            </span>
            <div>
              <div className="text-[16px] font-bold text-content">Coach</div>
              <div className="text-[13.5px] text-muted">View your sessions and schedule.</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {active.map((c) => (
              <button
                key={c.id}
                onClick={() => chooseView("coach", c.id)}
                className="rounded-xl border border-line px-3 py-2.5 text-left text-[15px] font-bold text-content transition-colors hover:border-klutch-blue"
              >
                {c.name}
                {c.sport && <span className="block text-[12.5px] font-medium text-muted">{c.sport}</span>}
              </button>
            ))}
            {active.length === 0 && <p className="col-span-2 text-[13.5px] text-muted">No coaches yet. The admin adds them.</p>}
          </div>
        </div>
      </div>

      <p className="mt-6 flex items-start gap-2 rounded-xl bg-[#FFF0DC] px-3 py-2.5 text-[13px] text-[#7A4100]">
        <Icon name="info" size={16} className="mt-px shrink-0" />
        Sign-in is off for the pilot. Anyone with this link can open any view.
      </p>
    </StartFrame>
  );
}

function ChoiceButton({ icon, title, body, onClick }: { icon: "settings" | "school"; title: string; body: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-line p-4 text-left transition-colors hover:border-klutch-blue"
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${icon === "settings" ? "bg-[#E3EEFF] text-[#0050C8]" : "bg-[#FFE9D6] text-[#A84A00]"}`}>
        <Icon name={icon} size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold text-content">{title}</span>
        <span className="mt-0.5 block text-[13.5px] text-muted">{body}</span>
      </span>
      <Icon name="chevron-right" size={20} className="shrink-0 text-muted" />
    </button>
  );
}

function StartFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-klutch-navy px-4 py-10">
      <img src="/brand/swoosh.svg" alt="" aria-hidden className="pointer-events-none absolute -right-24 -top-10 w-[38rem] max-w-none opacity-90" />
      <img src="/brand/athlete-orange.svg" alt="" aria-hidden className="pointer-events-none absolute bottom-6 left-6 hidden h-40 md:block" />
      <img src="/brand/athlete-lime.svg" alt="" aria-hidden className="pointer-events-none absolute bottom-20 left-40 hidden h-40 md:block" />
      <main className="relative w-full max-w-lg rounded-3xl bg-surface p-6 shadow-modal sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/brand/logo-k.png" alt="" width={46} height={50} className="h-[50px] w-auto" />
          <div>
            <div className="text-[1.375rem] font-black leading-none text-klutch-navy">KLUTCH SportsEd</div>
            <div className="mt-1 text-[13px] font-semibold text-muted">School Sports Development Programme</div>
          </div>
        </div>
        {children}
      </main>
    </div>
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
    <StartFrame>
      {status === "loading" ? (
        <p role="status" className="flex items-center gap-2 text-[15px] text-muted">
          <span className="h-2.5 w-2.5 animate-pulse-dot rounded-full bg-klutch-blue motion-reduce:animate-none" />
          Loading the dashboard…
        </p>
      ) : (
        <div role="alert">
          <h1 className="text-xl font-extrabold text-content">{message[status][0]}</h1>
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
    </StartFrame>
  );
}
