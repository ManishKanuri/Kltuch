// KLUTCH SportsEd — domain types for the JGS PET programme (see programme.ts).

export type Role = "admin" | "coach" | "school";

export type CoachStatus = "Active" | "Inactive";
export interface Coach {
  id: string;
  name: string;
  phone: string;
  assignedSchoolId: string;
  status: CoachStatus;
  // Decides which sessions the coach takes: each block, the classes playing it.
  sport: Sport | null;
  qualification: string | null; // the main one, "B.P.Ed"
  experienceYears: number | null;
  specialisation: string | null; // core expertise, comma-separated
  joiningDate: string | null;
  endDate: string | null;
  // Profile, shown to the school on Coaches. name stays the short name the
  // session sheet uses ("Kanna"); fullName is "Tholla Kannarao".
  fullName: string | null;
  headline: string | null; // "Certified Basketball Coach | TBA State Referee"
  bio: string | null;
  qualifications: string[];
  achievements: string[];
  photoUrl: string | null; // "/coaches/kanna.jpg"
  teamOrder: number | null; // place in the coaching team, shown side by side; null after the rest
}

export interface School {
  id: string;
  name: string;
  address: string;
  contactPerson: string;
  houses: string[]; // for the inter-house points table
}

// Badminton replaced Football in the programme on 30 Nov 2026. The database
// still knows "Football" (an enum value can't be dropped), but no session uses it.
export type Sport = "Basketball" | "Volleyball" | "Badminton";

export const SPORTS: Sport[] = ["Basketball", "Volleyball", "Badminton"];

export const SPORT_ICON: Record<Sport, "basketball" | "volleyball" | "badminton"> = {
  Basketball: "basketball",
  Volleyball: "volleyball",
  Badminton: "badminton",
};

// One weekly PET slot from the school's timetable. The coach assigned here is
// copied onto that slot's sessions that haven't been reported yet.
export interface TimetableSlot {
  id: string;
  schoolId: string;
  weekday: number; // 1 = Monday … 6 = Saturday
  period: number;
  startTime: string; // "14:10"
  endTime: string;
  groupLabel: string; // "10J/10L"
  grade: number | null; // null for a mixed group such as 9C/8A
  coachId: string | null;
}

// Holiday = the school had no class that day; it never counts as due or missed.
export type SessionStatus = "Not reported" | "Done" | "Not Done" | "Cancelled" | "Postponed" | "Holiday";

export interface Session {
  id: string;
  code: string; // "JGS-20261102-8D" (or "JGS-20261102-P8-8D"), stable for the life of the session
  schoolId: string;
  slotId: string | null;
  date: string;
  // The session sheet has no periods or times, so most sessions have none.
  period: number | null;
  startTime: string | null;
  endTime: string | null;
  groupLabel: string;
  grade: number | null;
  teachingWeek: number;
  block: number;
  weekInBlock: number;
  sport: Sport | null;
  curriculumCode: string | null;
  lesson: string | null;
  coachId: string | null; // lead coach (Coach 1 in the sheet)
  assistantCoachId: string | null; // assisting coach (Coach 2 in the sheet)
  activity: string | null; // the drill or activity taught
  status: SessionStatus;
  reason: string | null;
  actualDate: string | null; // when it really happened, if not on the scheduled date
  remarks: string | null; // internal to KLUTCH; never shown to the school
  reportedAt: string | null;
  studentsPresent: number | null;
}

// As the session sheet's Coach Attendance tab marks a day: P, HD, L, A, H.
// Late comes from marks made in the dashboard before the sheet took over.
export type AttendanceStatus = "Present" | "Late" | "Half Day" | "Leave" | "Absent" | "Holiday";
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ["Present", "Late", "Half Day", "Leave", "Absent", "Holiday"];
/** Days the coach worked (a half day counts). */
export const workedDay = (s: AttendanceStatus) => s === "Present" || s === "Late" || s === "Half Day";
/** Days the coach was expected at school: everything but a holiday. */
export const workingDay = (s: AttendanceStatus) => s !== "Holiday";

export interface CoachAttendance {
  id: string;
  coachId: string;
  date: string;
  status: AttendanceStatus;
}

export type EventCategory = "Inter-House" | "Interschool" | "Other";
export const EVENT_CATEGORIES: EventCategory[] = ["Inter-House", "Interschool", "Other"];

export interface SchoolEvent {
  id: string;
  schoolId: string;
  category: EventCategory;
  name: string;
  sport: string | null; // any sport, not only the programme's three
  date: string;
  endDate: string | null;
  classes: string | null; // "9–10"
  gender: "Boys" | "Girls" | "Mixed" | null;
  venue: string | null;
  participants: number | null;
  winner: string | null;
  runnerUp: string | null;
  result: string | null; // interschool: how JGS finished
  housePoints: Record<string, number>; // inter-house: points per house at this event
  notes: string | null;
}

// One class section's result in a fitness assessment, from the session sheet's
// Assessments tabs (class averages only, never a student's own time).
export interface ClassAssessment {
  id: string;
  assessment: string; // "600m Walk/Run"
  grade: number; // 9
  section: string; // "A"
  label: string; // "9A"
  completed: boolean; // a time was recorded
  avgSeconds: number | null; // the section's average time; 02:46 is 166
  students: number | null; // students timed (valid records)
  remarks: string | null; // how the timings were read, from the sheet
}

// An inter-house contest from the sheet's Tournament Backend tab. No winner yet
// means it hasn't been played.
export interface HouseResult {
  id: string;
  sport: string; // any sport: Kabaddi, Handball …
  category: string; // Juniors, Seniors
  division: string;
  date: string | null;
  winner: string | null;
  runnerUp: string | null;
  third: string | null;
  fourth: string | null;
  winnerScore: string | null;
  runnerUpScore: string | null;
  remarks: string | null;
  sheetRow: number | null;
}

// ---------- Access ----------
// Who can sign in. Access is granted only by an admin approving a request
// (or adding someone directly); see src/app/api/invite-user.

export type RequestStatus = "Pending" | "Approved" | "Rejected";

export interface AccessRequest {
  id: string;
  fullName: string;
  email: string;
  schoolName: string | null;
  status: RequestStatus;
  role: Role | null; // granted on approval
  note: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PortalUser {
  id: string;
  email: string;
  name: string | null;
  role: Role | null; // null: an account with no access set up
  coachId: string | null;
  schoolId: string | null;
  status: "Active" | "Invited" | "Inactive";
  lastSignIn: string | null;
  createdAt: string;
}
