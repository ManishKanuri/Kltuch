import type { IconName } from "@/components/icons";
import { ADMIN_SIGN_IN, OPEN_ACCESS } from "./access";
import { CONNECT } from "./connect";
import type { Role } from "./types";

export type ModuleKey =
  | "connect"
  | "dashboard"
  | "tracking"
  | "classes"
  | "assessments"
  | "coach-info"
  | "tournaments"
  | "curriculum"
  | "sessions"
  | "attendance"
  | "coach-analytics"
  | "onboarding"
  | "team-access";

export interface NavItem {
  key: ModuleKey;
  label: string;
  icon: IconName;
  /** Pages shown as tabs under this menu item; the first is the item's own page. */
  tabs?: { key: ModuleKey; label: string }[];
}

// Groups are separated by a gap in the sidebar, as in the deck.
export type NavGroup = NavItem[];

// KLUTCH Connect, the school's sports newsletter (src/lib/connect.ts), sits
// above the Dashboard. Until its edition is published only admins see it.
const CONNECT_ITEM: NavItem = { key: "connect", label: "KLUTCH Connect", icon: "newspaper" };
const connectFor = (published: boolean) => (published ? [CONNECT_ITEM] : []);

// Admins see and change everything. The menu follows the deck's five entries;
// the admin's other pages sit as tabs inside them.
const ADMIN_NAV: NavGroup[] = [
  [
    CONNECT_ITEM,
    {
      key: "dashboard",
      label: "Dashboard",
      icon: "home",
      tabs: [
        { key: "dashboard", label: "Programme overview" },
        { key: "classes", label: "Class analytics" },
        { key: "assessments", label: "Fitness assessment" },
      ],
    },
    {
      key: "tracking",
      label: "Session Tracking",
      icon: "grid",
      tabs: [
        { key: "tracking", label: "Session tracking" },
        { key: "sessions", label: "Session management" },
      ],
    },
    {
      key: "coach-info",
      label: "Coach Management",
      icon: "coaches",
      tabs: [
        { key: "coach-info", label: "Coaches" },
        { key: "attendance", label: "Attendance" },
        { key: "coach-analytics", label: "Coach analytics" },
        { key: "onboarding", label: "Onboarding" },
      ],
    },
    { key: "curriculum", label: "Curriculum", icon: "list" },
    { key: "tournaments", label: "Tournaments & Events", icon: "trophy" },
  ],
  // Accounts matter once admins (or everyone) sign in.
  ...(OPEN_ACCESS && !ADMIN_SIGN_IN ? [] : [[{ key: "team-access" as const, label: "User Management", icon: "users" as const }]]),
];

// The school views its programme, its classes' fitness assessment (from 5 Dec
// 2026) and its coaches' attendance (from 2 Dec 2026); it never sees remarks or
// the curriculum (KLUTCH's working plan).
const SCHOOL_NAV: NavGroup[] = [
  [
    ...connectFor(CONNECT.published),
    {
      key: "dashboard",
      label: "Dashboard",
      icon: "home",
      tabs: [
        { key: "dashboard", label: "Programme overview" },
        { key: "assessments", label: "Fitness assessment" },
      ],
    },
    { key: "tracking", label: "Session Tracking", icon: "grid" },
    { key: "tournaments", label: "Tournaments & Events", icon: "trophy" },
    {
      key: "coach-info",
      label: "Coaches",
      icon: "users",
      tabs: [
        { key: "coach-info", label: "Coaches" },
        { key: "attendance", label: "Attendance" },
      ],
    },
  ],
];

// Coaches view their schedule; admins record what happened.
const COACH_NAV: NavGroup[] = [
  [
    ...connectFor(CONNECT.published),
    { key: "dashboard", label: "My Week", icon: "home" },
    { key: "tracking", label: "Session Tracking", icon: "grid" },
    { key: "curriculum", label: "Curriculum", icon: "list" },
    { key: "tournaments", label: "Tournaments & Events", icon: "trophy" },
  ],
];

export const NAV: Record<Role, NavGroup[]> = { admin: ADMIN_NAV, school: SCHOOL_NAV, coach: COACH_NAV };

/** The menu item a page belongs to: its own entry, or the entry whose tabs hold it. */
export const navItemFor = (role: Role, m: ModuleKey): NavItem | undefined =>
  NAV[role].flat().find((item) => item.key === m || item.tabs?.some((t) => t.key === m));

export const canOpen = (role: Role, m: ModuleKey) => !!navItemFor(role, m);

/**
 * The page a view opens on: the school lands on KLUTCH Connect once it's
 * published; admins and coaches on their working page.
 */
export const homeFor = (role: Role): ModuleKey => (role === "school" && canOpen(role, "connect") ? "connect" : "dashboard");

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  coach: "Coach",
  school: "School",
};
