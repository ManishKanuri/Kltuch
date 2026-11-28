// What needs an admin's attention, for the header bell and the dashboard.

import { shortDay } from "./dates";
import { PROGRAMME } from "./programme";
import type { ModuleKey } from "./nav";
import type { Session } from "./types";

export interface AttentionItem {
  key: string;
  title: string;
  body: string;
  go: ModuleKey;
}

export function attentionItems(
  sessions: Session[],
  today: string,
  coachName: (id: string | null) => string,
  pendingRequests = 0
): AttentionItem[] {
  const items: AttentionItem[] = [];

  if (pendingRequests) {
    items.push({
      key: "requests",
      title: `${pendingRequests} access request${pendingRequests === 1 ? "" : "s"} waiting`,
      body: "Approve or turn down new people in User Management.",
      go: "team-access",
    });
  }

  const overdue = sessions.filter((s) => s.date < today && s.status === "Not reported");
  if (overdue.length) {
    items.push({
      key: "overdue",
      title: `${overdue.length} past session${overdue.length === 1 ? "" : "s"} not recorded`,
      body: "They count as not delivered until an admin records what happened.",
      go: "sessions",
    });
  }

  const upcoming = sessions.filter((s) => s.date >= today && s.status === "Not reported");
  const noCoach = upcoming.filter((s) => !s.coachId);
  if (noCoach.length) {
    items.push({
      key: "no-coach",
      title: `${noCoach.length} upcoming session${noCoach.length === 1 ? " has" : "s have"} no coach`,
      body: "Give each sport a coach on Coach Onboarding, then assign by sport.",
      go: "onboarding",
    });
  }

  const noSport = upcoming.filter((s) => !s.sport);
  if (noSport.length) {
    items.push({
      key: "no-sport",
      title: `${noSport.length} upcoming session${noSport.length === 1 ? " needs" : "s need"} a sport`,
      body: "A mixed group whose classes play different sports this block. Pick the sport in Session Management.",
      go: "sessions",
    });
  }

  // One coach in two places at once.
  const slots = new Map<string, Session[]>();
  for (const s of upcoming) {
    if (!s.coachId) continue;
    const key = `${s.coachId}|${s.date}|${s.period}`;
    slots.set(key, [...(slots.get(key) ?? []), s]);
  }
  const clashes = [...slots.values()].filter((list) => list.length > 1);
  if (clashes.length) {
    const [first] = clashes;
    items.push({
      key: "clash",
      title: `${clashes.length} double-booked period${clashes.length === 1 ? "" : "s"}`,
      body: `${coachName(first[0].coachId)} has ${first.map((s) => s.groupLabel).join(" and ")} at the same time on ${shortDay(first[0].date)}.`,
      go: "sessions",
    });
  }

  if (sessions.length && !sessions.some((s) => s.date > PROGRAMME.firstLoadEnd)) {
    items.push({
      key: "later-weeks",
      title: `Sessions are loaded up to ${shortDay(PROGRAMME.firstLoadEnd)}`,
      body: "Add the later weeks from Session Management once the school confirms its calendar.",
      go: "sessions",
    });
  }

  return items;
}
