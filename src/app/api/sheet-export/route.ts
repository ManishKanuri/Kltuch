import { NextResponse } from "next/server";
import { deliveryRate, tally, tallyBy } from "@/lib/analytics";
import { todayISO } from "@/lib/dates";
import { PROGRAMME, curriculumDrills } from "@/lib/programme";
import { sessionClass, weekDates, type Cell } from "@/lib/report";
import { SHEET_STATUSES, sheetOrder, toSheetRow } from "@/lib/sheet";
import { serviceClient, sheetAuthorised } from "@/lib/supabase/admin";
import { mapCoach, mapCoachAttendance, mapEvent, mapSession } from "@/lib/supabase/mappers";
import { SPORTS } from "@/lib/types";

// The programme's data for the Google Sheet's script (integrations/google-sheets):
// every session as a row of the sheet's Session Management tab, the lists for
// its dropdowns, and summary tabs. Server-only: it reads with the secret key,
// so it answers only requests carrying SHEETS_EXPORT_TOKEN.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!sheetAuthorised(request)) return NextResponse.json({ error: "Not authorised" }, { status: 401 });

  // Taken before reading, a second early to allow for clock drift between
  // Vercel and the database: a session created after this may not be in what
  // the sheet receives, so the sheet's next sync never mistakes it for one
  // deleted from the sheet.
  const asOf = new Date(Date.now() - 1000).toISOString();
  const db = serviceClient();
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
    all((a, b) => db.from("pet_sessions").select("*").eq("school_id", school.id).order("date").order("id").range(a, b)),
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
    [label, ...(label === "Week" ? ["Dates"] : []), "Planned", "Due so far", "Completed", "Postponed", "Missed", "Not recorded", "Holidays", "Delivery %"],
    ...[...groups].map(([key, t]) => [...describe(key), t.total, t.due, t.Done, t.Postponed, t.Missed, t["Not reported"], t.holiday, deliveryRate(t)]),
  ];
  const byWeek = new Map([...tallyBy(sessions, today, (s) => String(s.teachingWeek))].sort((a, b) => Number(a[0]) - Number(b[0])));
  const byClass = new Map([...tallyBy(sessions, today, sessionClass)].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })));

  const tabs: { name: string; rows: Cell[][] }[] = [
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

  const lists = {
    sports: SPORTS,
    statuses: SHEET_STATUSES,
    coaches: coaches.filter((c) => c.status === "Active").map((c) => c.name),
    // Drills already used, then each sport's curriculum drills (Badminton's are new).
    activities: [
      ...new Set([
        ...sessions.map((s) => s.activity).filter((a): a is string => !!a).sort(),
        ...SPORTS.flatMap(curriculumDrills),
      ]),
    ],
  };

  return NextResponse.json(
    { asOf, updatedAt: new Date().toISOString(), today, sessions: sheetOrder(sessions).map((s) => toSheetRow(s, coachName)), lists, tabs },
    { headers: { "Cache-Control": "no-store" } }
  );
}
