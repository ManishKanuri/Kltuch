// Maps snake_case Supabase rows to the camelCase app types in src/lib/types.ts.
// Components only ever see the app shapes, never raw database rows.

import type {
  AccessRequest,
  AttendanceStatus,
  ClassAssessment,
  Coach,
  CoachAttendance,
  EventCategory,
  HouseResult,
  School,
  SchoolEvent,
  Session,
  Sport,
  TimetableSlot,
} from "../types";
import type { Database } from "./database.types";

type Tables = Database["public"]["Tables"];
type SchoolRow = Tables["schools"]["Row"];
type CoachRow = Tables["coaches"]["Row"];
type CoachAttendanceRow = Tables["coach_attendance"]["Row"];
type SlotRow = Tables["timetable_slots"]["Row"];
type SessionRow = Tables["pet_sessions"]["Row"];
type EventRow = Tables["school_events"]["Row"];
type RequestRow = Tables["access_requests"]["Row"];
type AssessmentRow = Tables["class_assessments"]["Row"];
type HouseResultRow = Tables["house_results"]["Row"];

// Postgres returns "14:10:00"; the app works in "14:10".
const hhmm = (time: string) => time.slice(0, 5);
const hhmmOrNull = (time: string | null) => (time ? hhmm(time) : null);

export function mapSchool(row: SchoolRow): School {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    contactPerson: row.contact_person,
    houses: row.houses,
  };
}

export function mapCoach(row: CoachRow): Coach {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    assignedSchoolId: row.assigned_school_id,
    status: row.status,
    sport: row.sport as Sport | null,
    qualification: row.qualification,
    experienceYears: row.experience_years,
    specialisation: row.specialisation,
    joiningDate: row.joining_date,
    endDate: row.end_date,
    fullName: row.full_name,
    headline: row.headline,
    bio: row.bio,
    qualifications: row.qualifications,
    achievements: row.achievements,
    photoUrl: row.photo_url,
    teamOrder: row.team_order,
  };
}

export function mapCoachAttendance(row: CoachAttendanceRow): CoachAttendance {
  return {
    id: row.id,
    coachId: row.coach_id,
    date: row.date,
    status: row.status as AttendanceStatus,
  };
}

export function mapSlot(row: SlotRow): TimetableSlot {
  return {
    id: row.id,
    schoolId: row.school_id,
    weekday: row.weekday,
    period: row.period,
    startTime: hhmm(row.start_time),
    endTime: hhmm(row.end_time),
    groupLabel: row.group_label,
    grade: row.grade,
    coachId: row.coach_id,
  };
}

export function mapSession(row: SessionRow): Session {
  return {
    id: row.id,
    code: row.code,
    schoolId: row.school_id,
    slotId: row.slot_id,
    date: row.date,
    period: row.period,
    startTime: hhmmOrNull(row.start_time),
    endTime: hhmmOrNull(row.end_time),
    groupLabel: row.group_label,
    grade: row.grade,
    teachingWeek: row.teaching_week,
    block: row.block,
    weekInBlock: row.week_in_block,
    // The enum still lists the demo's Tennis; JGS sessions never use it.
    sport: row.sport as Sport | null,
    curriculumCode: row.curriculum_code,
    lesson: row.lesson,
    coachId: row.coach_id,
    assistantCoachId: row.assistant_coach_id,
    activity: row.activity,
    additional: row.additional_sessions,
    status: row.status,
    reason: row.reason,
    actualDate: row.actual_date,
    remarks: row.remarks,
    reportedAt: row.reported_at,
    studentsPresent: row.students_present,
  };
}

export function mapEvent(row: EventRow): SchoolEvent {
  return {
    id: row.id,
    schoolId: row.school_id,
    category: row.category as EventCategory,
    name: row.name,
    sport: row.sport,
    date: row.event_date,
    endDate: row.end_date,
    classes: row.classes,
    gender: row.gender as SchoolEvent["gender"],
    venue: row.venue,
    participants: row.participants,
    winner: row.winner,
    runnerUp: row.runner_up,
    result: row.result,
    housePoints: (row.house_points ?? {}) as Record<string, number>,
    notes: row.notes,
  };
}

export function mapAssessment(row: AssessmentRow): ClassAssessment {
  return {
    id: row.id,
    assessment: row.assessment,
    grade: row.grade,
    section: row.section,
    label: `${row.grade}${row.section}`,
    completed: row.status === "Completed" && row.avg_seconds !== null,
    avgSeconds: row.avg_seconds === null ? null : Number(row.avg_seconds),
    students: row.students_assessed,
    remarks: row.remarks,
  };
}

export function mapHouseResult(row: HouseResultRow): HouseResult {
  return {
    id: row.id,
    sport: row.sport,
    category: row.category,
    division: row.division,
    date: row.event_date,
    winner: row.winner,
    runnerUp: row.runner_up,
    third: row.third_place,
    fourth: row.fourth_place,
    winnerScore: row.winner_score,
    runnerUpScore: row.runner_up_score,
    remarks: row.remarks,
    sheetRow: row.sheet_row,
  };
}

export function mapRequest(row: RequestRow): AccessRequest {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    schoolName: row.school_name,
    status: row.status as AccessRequest["status"],
    role: row.role,
    note: row.note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  };
}
