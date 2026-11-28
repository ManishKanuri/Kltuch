import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { deliveryRate, tally, tallyBy } from "@/lib/analytics";
import { todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { sessionClass, sessionRows, weekDates, type Cell } from "@/lib/report";
import type { Database } from "@/lib/supabase/database.types";
import { mapCoach, mapCoachAttendance, mapEvent, mapSession } from "@/lib/supabase/mappers";

// The programme's data as spreadsheet tabs, for the Google Sheet script
// (integrations/google-sheets). Server-only: it reads with the secret key, so
// it answers only requests carrying SHEETS_EXPORT_TOKEN.
export const dynamic = "force-dynamic";

function authorised(request: Request) {
  const token = process.env.SHEETS_EXPORT_TOKEN;
  const sent = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!token || token.length < 24 || sent.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(sent), Buffer.from(token));
}

export async function GET(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Not authorised" }, { status: 401 });

  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const all = async <Row,>(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>) => {
    const rows: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await page(from, from + 999);
      if (error) throw error;
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) return rows;
    }
  };

  const { data: school, error } = await db.from("schools").select("id").eq("name", PROGRAMME.schoolName).single();
  if (error || !school) return NextResponse.json({ error: "Programme school not found" }, { status: 500 });

  const [coachRows, sessionRecords, eventRows] = await Promise.all([
    all((a, b) => db.from("coaches").select("*").eq("assigned_school_id", school.id).order("id").range(a, b)),
    all((a, b) => db.from("pet_sessions").select("*").eq("school_id", school.id).order("date").order("start_time").order("id").range(a, b)),
    all((a, b) => db.from("school_events").select("*").eq("school_id", school.id).order("event_date").range(a, b)),
  ]);
  const coaches = coachRows.map(mapCoach);
  const attendanceRows = coaches.length
    ? await all((a, b) => db.from("coach_attendance").select("*").in("coach_id", coaches.map((c) => c.id)).order("date").range(a, b))
    : [];
  const sessions = sessionRecords.map(mapSession);
  const attendance = attendanceRows.map(mapCoachAttendance);
  const events = eventRows.map(mapEvent);
  const today = todayISO();
  const coachName = (id: string | null) => coaches.find((c) => c.id === id)?.name ?? "";

  const summary = (label: string, groups: Map<string, ReturnType<typeof tally>>, describe: (key: string) => Cell[]): Cell[][] => [
    [label, ...(label === "Week" ? ["Dates"] : []), "Planned", "Due so far", "Completed", "Postponed", "Missed", "Not recorded", "Delivery %"],
    ...[...groups].map(([key, t]) => [...describe(key), t.total, t.due, t.Done, t.Postponed, t.Missed, t["Not reported"], deliveryRate(t)]),
  ];
  const byWeek = new Map([...tallyBy(sessions, today, (s) => String(s.teachingWeek))].sort((a, b) => Number(a[0]) - Number(b[0])));
  const byClass = new Map([...tallyBy(sessions, today, sessionClass)].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })));

  const tabs: { name: string; rows: Cell[][] }[] = [
    { name: "Sessions", rows: sessionRows(sessions, today, coachName, true) },
    { name: "Weekly Summary", rows: summary("Week", byWeek, (w) => [Number(w), weekDates(Number(w))]) },
    { name: "Class Summary", rows: summary("Class", byClass, (c) => [c]) },
    {
      name: "Coach Attendance",
      rows: [["Date", "Coach", "Status"], ...attendance.map((a) => [a.date, coachName(a.coachId), a.status])],
    },
    {
      name: "Coaches",
      rows: [
        ["Coach", "Sport", "Phone", "Qualification", "Experience (years)", "Specialisation", "Joining date", "End date", "Status"],
        ...coaches.map((c) => [c.name, c.sport, c.phone, c.qualification, c.experienceYears, c.specialisation, c.joiningDate, c.endDate, c.status]),
      ],
    },
    {
      name: "Tournaments & Events",
      rows: [
        ["Date", "End date", "Type", "Event", "Sport", "Classes", "Boys or girls", "Venue", "Participants", "Winner", "Runner-up", "JGS result", "House points", "Notes"],
        ...events.map((e) => [
          e.date,
          e.endDate,
          e.category,
          e.name,
          e.sport,
          e.classes,
          e.gender,
          e.venue,
          e.participants,
          e.winner,
          e.runnerUp,
          e.result,
          Object.entries(e.housePoints)
            .map(([house, points]) => `${house} ${points}`)
            .join(", "),
          e.notes,
        ]),
      ],
    },
  ];

  return NextResponse.json({ updatedAt: new Date().toISOString(), today, tabs }, { headers: { "Cache-Control": "no-store" } });
}
