import type { IconName } from "@/components/icons";
import { OPEN_ACCESS } from "./access";
import type { Role } from "./types";

export type ModuleKey =
  | "dashboard"
  | "tracking"
  | "classes"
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
}

// Groups are separated by a gap in the sidebar, as in the deck.
export type NavGroup = NavItem[];

// Admins see and change everything: the programme's analytics first, then
// the day-to-day operations.
const ADMIN_NAV: NavGroup[] = [
  [
    { key: "dashboard", label: "Dashboard", icon: "home" },
    { key: "tracking", label: "Session Tracking", icon: "grid" },
    { key: "classes", label: "Class Analytics", icon: "analytics" },
    { key: "coach-info", label: "Coaches Information", icon: "users" },
    { key: "tournaments", label: "Tournaments", icon: "trophy" },
    { key: "curriculum", label: "Curriculum", icon: "list" },
  ],
  [
    { key: "sessions", label: "Session Management", icon: "clipboard" },
    { key: "attendance", label: "Coach Attendance", icon: "calendar" },
    { key: "coach-analytics", label: "Coach Analytics", icon: "analytics" },
    { key: "onboarding", label: "Coach Onboarding", icon: "user-plus" },
  ],
  // Accounts only matter once sign-in is back on.
  ...(OPEN_ACCESS ? [] : [[{ key: "team-access" as const, label: "User Management", icon: "users" as const }]]),
];

// The school views its programme; it never sees coach attendance or remarks.
const SCHOOL_NAV: NavGroup[] = [
  [
    { key: "dashboard", label: "Dashboard", icon: "home" },
    { key: "tracking", label: "Session Tracking", icon: "grid" },
    { key: "curriculum", label: "Curriculum", icon: "list" },
    { key: "tournaments", label: "Tournaments & Events", icon: "trophy" },
    { key: "coach-info", label: "Coaches", icon: "users" },
  ],
];

// Coaches view their schedule; admins record what happened.
const COACH_NAV: NavGroup[] = [
  [
    { key: "dashboard", label: "My Week", icon: "home" },
    { key: "tracking", label: "Session Tracking", icon: "grid" },
    { key: "curriculum", label: "Curriculum", icon: "list" },
    { key: "tournaments", label: "Tournaments & Events", icon: "trophy" },
  ],
];

export const NAV: Record<Role, NavGroup[]> = { admin: ADMIN_NAV, school: SCHOOL_NAV, coach: COACH_NAV };

export const canOpen = (role: Role, m: ModuleKey) => NAV[role].some((group) => group.some((item) => item.key === m));

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  coach: "Coach",
  school: "School",
};
