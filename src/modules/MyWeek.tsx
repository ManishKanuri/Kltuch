"use client";

// A coach's home: today's sessions and the week ahead, read-only. KLUTCH
// admins record what happened.

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { addDays, dayLabel, monthLabel, shortDay, todayISO } from "@/lib/dates";
import { sectionOf, teachingWeek, weekStart } from "@/lib/programme";
import { workedDay, type Session } from "@/lib/types";
import { Icon } from "@/components/icons";
import { LessonLine, SessionDetails, SessionStatusPill, coachesLabel, periodLabel } from "@/components/session";
import { Card, Note, PageHeader, Panel, SportPill, StatTile, TileRow } from "@/components/ui";
import { byClass, bySessionTime, sessionClass, takes } from "./shared";

export default function MyWeek() {
  const { sessions, attendance, coaches, currentCoachId, coachName } = useStore();
  const today = todayISO();
  const coach = coaches.find((c) => c.id === currentCoachId);
  const [open, setOpen] = useState<Session | null>(null);
  const mine = useMemo(
    () => sessions.filter((s) => takes(s, currentCoachId)).sort(bySessionTime),
    [sessions, currentCoachId]
  );
  const week = teachingWeek(today) ?? 1;
  const monday = weekStart(week);
  const days = [0, 1, 2, 3, 4, 5].map((n) => addDays(monday, n));
  const thisWeek = mine.filter((s) => s.date >= monday && s.date <= days[5]);
  const todays = mine.filter((s) => s.date === today);
  const nextUp = mine.filter((s) => s.date > days[5]).slice(0, 8);
  const month = today.slice(0, 7);
  const marks = attendance.filter((a) => a.coachId === currentCoachId && a.date.startsWith(month));
  // The classes this coach takes this week (two coaches can share a sport).
  const myClasses = [...new Set(thisWeek.map(sessionClass))].sort(byClass);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MY WEEK"
        title={coach ? `${coach.name}’s week` : "My week"}
        sub={
          coach?.sport
            ? `${coach.sport} coach.${myClasses.length ? ` This week you take ${myClasses.join(", ")}.` : ""}`
            : "Your PET sessions at JGS."
        }
        school
      />

      <TileRow cols={4}>
        <StatTile label="Today" value={todays.length} sub={todays.length === 1 ? "session" : "sessions"} icon="clock" tone="blue" />
        <StatTile label="This week" value={thisWeek.length} sub={`${thisWeek.filter((s) => s.status === "Done").length} completed so far`} icon="calendar" tone="green" />
        <StatTile label="Completed overall" value={mine.filter((s) => s.status === "Done").length} sub={`of ${mine.filter((s) => s.date <= today).length} due`} icon="check-circle" tone="purple" />
        <StatTile
          label={`Attendance, ${monthLabel(month).split(" ")[0]}`}
          value={marks.filter((m) => workedDay(m.status)).length}
          sub={`days worked${marks.some((m) => m.status === "Leave") ? `, ${marks.filter((m) => m.status === "Leave").length} on leave` : ""}`}
          icon="attendance"
          tone="orange"
        />
      </TileRow>

      <Panel title="Today" sub={dayLabel(today)}>
        {todays.length === 0 ? (
          <p className="text-[15px] text-muted">No sessions today.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {todays.map((s) => (
              <li key={s.id}>
                <button onClick={() => setOpen(s)} className="w-full rounded-xl border border-line p-4 text-left transition-colors hover:border-klutch-blue">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[1.25rem] font-extrabold text-content">{s.groupLabel}</div>
                      <div className="text-[13.5px] text-muted">{[periodLabel(s), coachesLabel(s, coachName)].filter(Boolean).join(", ")}</div>
                    </div>
                    <SessionStatusPill s={s} today={today} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[14.5px]">
                    <SportPill sport={s.sport} />
                    <LessonLine s={s} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="This Week" sub={`${shortDay(monday)} to ${shortDay(days[5])}`}>
          <ul className="divide-y divide-line">
            {days.map((d) => {
              const list = thisWeek.filter((s) => s.date === d);
              return (
                <li key={d} className={`py-3 ${d === today ? "rounded-lg bg-[#F3F7FF] px-2" : ""}`}>
                  <div className="mb-1.5 text-[14.5px] font-bold text-content">
                    {shortDay(d)}
                    {d === today && <span className="ml-2 text-[12.5px] font-semibold text-accent">Today</span>}
                  </div>
                  {list.length === 0 ? (
                    <p className="text-[14px] text-muted">No sessions</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {list.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setOpen(s)}
                          className="rounded-lg border border-line px-2.5 py-1 text-[13.5px] font-semibold text-content hover:border-klutch-blue"
                        >
                          {s.period ? `P${s.period} ` : ""}
                          {s.groupLabel}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Coming Up" sub="Your next sessions after this week.">
          {nextUp.length === 0 ? (
            <p className="text-[15px] text-muted">Nothing scheduled yet after this week.</p>
          ) : (
            <ul className="divide-y divide-line">
              {nextUp.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[14.5px]">
                  <span>
                    <span className="font-bold text-content">{shortDay(s.date)}</span>
                    <span className="ml-2 text-muted">
                      {s.period ? `P${s.period}, ` : ""}
                      {sessionClass(s)} {sectionOf(s.groupLabel)}
                    </span>
                  </span>
                  <SportPill sport={s.sport} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Card className="flex items-start gap-3 p-4">
        <Icon name="lock" size={20} className="mt-0.5 shrink-0 text-muted" />
        <div className="text-[14.5px] text-content">
          KLUTCH admins record every session and your attendance. If a session didn’t happen as planned, tell the admin so the school
          sees the right reason.
          <Note>Session Tracking shows every coach’s sessions if you need to check the full timetable.</Note>
        </div>
      </Card>

      {open && <SessionDetails session={open} onClose={() => setOpen(null)} showRemarks={false} />}
    </div>
  );
}
