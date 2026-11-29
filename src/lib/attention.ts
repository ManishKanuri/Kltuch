// What needs an admin's attention, for the header bell and the dashboard.

import { addDays, shortDay } from "./dates";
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
      body: "They count as not delivered until they're recorded here or in the session sheet.",
      go: "sessions",
    });
  }

  const upcoming = sessions.filter((s) => s.date >= today && s.status === "Not reported");
  const noCoach = upcoming.filter((s) => !s.coachId && !s.assistantCoachId);
  if (noCoach.length) {
    items.push({
      key: "no-coach",
      title: `${noCoach.length} upcoming session${noCoach.length === 1 ? " has" : "s have"} no coach`,
      body: "Set Coach 1 and Coach 2 in Session Management or the session sheet.",
      go: "sessions",
    });
  }

  const noSport = upcoming.filter((s) => !s.sport);
  if (noSport.length) {
    items.push({
      key: "no-sport",
      title: `${noSport.length} upcoming session${noSport.length === 1 ? " needs" : "s need"} a sport`,
      body: "Pick the sport in Session Management or the session sheet.",
      go: "sessions",
    });
  }

  // One coach in two places at once (only sessions with a set period can clash).
  const slots = new Map<string, Session[]>();
  for (const s of upcoming) {
    if (!s.period) continue;
    for (const coachId of [s.coachId, s.assistantCoachId]) {
      if (!coachId) continue;
      const key = `${coachId}|${s.date}|${s.period}`;
      slots.set(key, [...(slots.get(key) ?? []), s]);
    }
  }
  const clashes = [...slots.values()].filter((list) => list.length > 1);
  if (clashes.length) {
    const [first] = clashes;
    items.push({
      key: "clash",
      title: `${clashes.length} double-booked period${clashes.length === 1 ? "" : "s"}`,
      body: `${coachName([...slots].find(([, list]) => list === first)![0].split("|")[0])} has ${first.map((s) => s.groupLabel).join(" and ")} at the same time on ${shortDay(first[0].date)}.`,
      go: "sessions",
    });
  }

  // The plan runs out within a week.
  const lastDate = sessions.reduce((last, s) => (s.date > last ? s.date : last), "");
  if (lastDate && lastDate < addDays(today, 7)) {
    items.push({
      key: "later-weeks",
      title: `Sessions are planned up to ${shortDay(lastDate)}`,
      body: "Add the next weeks in the session sheet once they're planned.",
      go: "sessions",
    });
  }

  return items;
}
