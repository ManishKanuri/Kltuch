"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  isAuthRetryableFetchError,
  type PostgrestError,
  type RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";
import type {
  AccessRequest,
  AttendanceStatus,
  ClassAssessment,
  Coach,
  CoachAttendance,
  HouseResult,
  Role,
  School,
  SchoolEvent,
  Session,
  Sport,
  TimetableSlot,
} from "./types";
import { ADMIN_SIGN_IN, OPEN_ACCESS, SCHOOL_SIGN_IN, VIEW_KEY } from "./access";
import { PERIODS, PROGRAMME, blockOf, gradeOf, sessionCode, teachingWeek, weekInBlock } from "./programme";
import type { ModuleKey } from "./nav";
import { createClient } from "./supabase/client";
import type { Database } from "./supabase/database.types";
import {
  mapAssessment,
  mapCoach,
  mapCoachAttendance,
  mapEvent,
  mapHouseResult,
  mapRequest,
  mapSchool,
  mapSession,
  mapSlot,
} from "./supabase/mappers";

// ---- lightweight id generator for optimistic-update temp IDs ----
// (overwritten by the real UUID once each insert's response comes back)
let _idc = 1000;
const nid = (p: string) => `${p}_${++_idc}`;
const isTempId = (id: string) => /^[a-z]+_\d+$/.test(id);

// Our own optimistic insert and its realtime echo can land in either order,
// so every merge is keyed by id to keep a row from appearing twice.
function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

function swapTemp<T extends { id: string }>(list: T[], tempId: string, real: T): T[] {
  const rest = list.filter((x) => x.id !== real.id);
  return rest.some((x) => x.id === tempId) ? rest.map((x) => (x.id === tempId ? real : x)) : [...rest, real];
}

// Puts back the old values after a failed save, unless a newer change (another
// tap, or someone else's edit arriving live) has replaced ours in the meantime.
function revertIfUnchanged<T extends { id: string }>(list: T[], id: string, sent: Partial<T>, previous: Partial<T>): T[] {
  return list.map((item) => {
    if (item.id !== id) return item;
    const stillOurs = (Object.keys(sent) as (keyof T)[]).every((key) => item[key] === sent[key]);
    return stillOurs ? { ...item, ...previous } : item;
  });
}

type Tables = Database["public"]["Tables"];

// The API returns at most 1,000 rows per request (Supabase's max_rows) and a
// plain select silently stops there, so read every table in pages.
const PAGE_SIZE = 1000;
async function selectAllPages<Row>(
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>
): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

// What a session edit can change, in app terms and in database columns.
export type SessionPatch = Partial<
  Pick<
    Session,
    | "status"
    | "reason"
    | "actualDate"
    | "remarks"
    | "coachId"
    | "assistantCoachId"
    | "activity"
    | "sport"
    | "curriculumCode"
    | "lesson"
    | "studentsPresent"
  >
>;
const SESSION_COLUMNS: Record<keyof SessionPatch, keyof Tables["pet_sessions"]["Update"]> = {
  status: "status",
  reason: "reason",
  actualDate: "actual_date",
  remarks: "remarks",
  coachId: "coach_id",
  assistantCoachId: "assistant_coach_id",
  activity: "activity",
  sport: "sport",
  curriculumCode: "curriculum_code",
  lesson: "lesson",
  studentsPresent: "students_present",
};

export type CoachPatch = Partial<Omit<Coach, "id" | "assignedSchoolId">>;
const COACH_COLUMNS: Record<keyof CoachPatch, keyof Tables["coaches"]["Update"]> = {
  name: "name",
  phone: "phone",
  status: "status",
  sport: "sport",
  qualification: "qualification",
  experienceYears: "experience_years",
  specialisation: "specialisation",
  joiningDate: "joining_date",
  endDate: "end_date",
  fullName: "full_name",
  headline: "headline",
  bio: "bio",
  qualifications: "qualifications",
  achievements: "achievements",
  photoUrl: "photo_url",
  teamOrder: "team_order",
};

export type EventInput = Omit<SchoolEvent, "id" | "schoolId">;
const EVENT_COLUMNS: Record<keyof EventInput, keyof Tables["school_events"]["Update"]> = {
  category: "category",
  name: "name",
  sport: "sport",
  date: "event_date",
  endDate: "end_date",
  classes: "classes",
  gender: "gender",
  venue: "venue",
  participants: "participants",
  winner: "winner",
  runnerUp: "runner_up",
  result: "result",
  housePoints: "house_points",
  notes: "notes",
};

/** App-shaped fields to database columns, using a key-to-column table. */
function toColumns<P extends object, R>(patch: P, columns: Record<keyof P, keyof R>): R {
  const row = {} as R;
  for (const [key, value] of Object.entries(patch) as [keyof P, unknown][]) {
    (row as Record<string, unknown>)[columns[key] as string] = value;
  }
  return row;
}

/** An extra session added by hand, outside the weekly timetable. */
export interface ExtraSession {
  date: string;
  period: number | null; // sessions from the sheet have none
  groupLabel: string;
  sport: Sport;
  activity: string | null;
  coachId: string | null;
  assistantCoachId: string | null;
}

// Until the data (and, with sign-in on, the user's profile) arrives, the app
// shows a loading screen rather than guessing a role and flashing the wrong
// screens. With sign-in off, "choose" asks who is using the app.
export type StartupStatus = "loading" | "choose" | "ready" | "no-profile" | "no-programme" | "error";

export type AttendanceMark = AttendanceStatus | null;

export interface ToastMsg {
  id: number;
  text: string;
}

interface Viewer {
  role: Role;
  coachId: string | null;
}

interface StoreShape {
  // identity + navigation
  // `role` is what the UI renders as. With sign-in on it comes from the
  // user's profile (admins may preview other views); with sign-in off it is
  // the view picked on the start screen.
  role: Role;
  actualRole: Role;
  setRole: (r: Role) => void;
  openAccess: boolean;
  // The admin view needs a signed-in admin (src/lib/access.ts).
  adminSignIn: boolean;
  chooseView: (role: Role, coachId?: string | null) => void;
  switchView: () => void;
  active: ModuleKey | null; // null: the view's home page (homeFor in nav.ts)
  setActive: (m: ModuleKey | null) => void;
  currentCoachId: string;
  setCurrentCoachId: (id: string) => void;
  // The signed-in account. With admin and school sign-in, set only while an
  // admin or the school's account is signed in.
  userEmail: string | null;
  // Which of those it is (open access only).
  signedInRole: "admin" | "school" | null;
  signOut: () => void;

  // data (the programme's school only)
  school: School | null;
  schools: School[];
  coaches: Coach[];
  slots: TimetableSlot[];
  sessions: Session[];
  attendance: CoachAttendance[];
  events: SchoolEvent[];
  // From the session sheet only: class sections' assessment averages, and inter-house results.
  assessments: ClassAssessment[];
  houseResults: HouseResult[];
  // Requests for access; only admins can read them (empty for everyone else).
  requests: AccessRequest[];
  status: StartupStatus;
  // True while the realtime channel is connected and streaming changes.
  live: boolean;

  // actions: each shows its change at once and resolves true once the
  // database has saved it. On failure the change is undone and a toast says so.
  updateSession: (id: string, patch: SessionPatch) => Promise<boolean>;
  addExtraSession: (s: ExtraSession) => Promise<boolean>;
  addCoach: (c: CoachPatch & { name: string }) => Promise<boolean>;
  updateCoach: (id: string, patch: CoachPatch) => Promise<boolean>;
  setAttendance: (coachId: string, date: string, mark: AttendanceMark) => Promise<boolean>;
  addEvent: (e: EventInput) => Promise<boolean>;
  updateEvent: (id: string, patch: Partial<EventInput>) => Promise<boolean>;
  deleteEvent: (id: string) => Promise<boolean>;
  setHouses: (houses: string[]) => Promise<boolean>;
  rejectRequest: (id: string, note: string | null) => Promise<boolean>;

  // helpers
  coachName: (id: string | null) => string;
  schoolName: (id: string) => string;

  // toasts
  toasts: ToastMsg[];
  toast: (text: string) => void;
  dismissToast: (id: number) => void;
}

const Ctx = createContext<StoreShape | null>(null);


function readStoredViewer(): Viewer | null {
  try {
    const raw = window.localStorage.getItem(VIEW_KEY);
    const parsed = raw ? (JSON.parse(raw) as Viewer) : null;
    return parsed && ["admin", "coach", "school"].includes(parsed.role) ? parsed : null;
  } catch {
    return null;
  }
}

function storeViewer(viewer: Viewer | null) {
  try {
    if (viewer) window.localStorage.setItem(VIEW_KEY, JSON.stringify(viewer));
    else window.localStorage.removeItem(VIEW_KEY);
  } catch {
    // Private windows can refuse storage; the view is simply asked for again.
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);

  // ---- who is using the app ----
  // Signed in: the authenticated role, "coach" (least privilege) until the
  // profile loads; never trust a default of "admin".
  const [actualRole, setActualRole] = useState<Role>("coach");
  const [actualCoachId, setActualCoachId] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [viewAsRole, setViewAsRole] = useState<Role | null>(null);
  // Sign-in off: the view picked on the start screen (remembered per device).
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [viewerRead, setViewerRead] = useState(!OPEN_ACCESS);
  // Admin and school sign-in: who is signed in on this device, a KLUTCH admin
  // or the school's account, once it has been checked.
  const [signedIn, setSignedIn] = useState<{ email: string; role: "admin" | "school" } | null>(null);
  const [signInChecked, setSignInChecked] = useState(!(OPEN_ACCESS && (ADMIN_SIGN_IN || SCHOOL_SIGN_IN)));
  const adminEmail = signedIn?.role === "admin" ? signedIn.email : null;
  // The admin view needs a signed-in admin, and the school view the school's
  // account or an admin; a device that picked one without it goes back to the
  // start screen.
  const viewerAllowed =
    !!viewer && !(viewer.role === "admin" && ADMIN_SIGN_IN && !adminEmail) && !(viewer.role === "school" && SCHOOL_SIGN_IN && !signedIn);

  const role: Role = OPEN_ACCESS ? (viewerAllowed ? viewer!.role : "school") : (viewAsRole ?? actualRole);
  const setRole = useCallback(
    (r: Role) => {
      if (!OPEN_ACCESS) setViewAsRole(actualRole === "admin" ? r : null);
    },
    [actualRole]
  );

  const [active, setActive] = useState<ModuleKey | null>(null);
  const [previewCoachId, setPreviewCoachId] = useState("");

  const chooseView = useCallback(
    async (r: Role, coachId: string | null = null) => {
      // The admin view without an admin signed in, or the school view without
      // the school's account (or an admin): sign in first, and the login page
      // opens the account's view. The school's account signs out first to open
      // the admin view, since the login page doesn't open while signed in.
      if ((r === "admin" && ADMIN_SIGN_IN && !adminEmail) || (r === "school" && SCHOOL_SIGN_IN && !signedIn)) {
        if (signedIn) await supabase.auth.signOut({ scope: "local" });
        window.location.assign(`/login?view=${r}`);
        return;
      }
      const next = { role: r, coachId };
      setViewer(next);
      storeViewer(next);
      setActive(null);
    },
    [adminEmail, signedIn, supabase]
  );
  const switchView = useCallback(() => {
    setViewer(null);
    storeViewer(null);
  }, []);

  const signOut = useCallback(async () => {
    if (OPEN_ACCESS && signedIn) {
      await supabase.auth.signOut({ scope: "local" });
      storeViewer(null);
      // A full page load drops what the admin's session loaded.
      window.location.assign("/");
      return;
    }
    if (OPEN_ACCESS) return switchView();
    // Signs out this device only; the user's other devices stay signed in.
    await supabase.auth.signOut({ scope: "local" });
    // A full page load drops everything this page holds in memory.
    window.location.assign("/login");
  }, [supabase, switchView, signedIn]);

  // ---- Supabase-backed state ----
  const [schools, setSchools] = useState<School[]>([]);
  const [school, setSchool] = useState<School | null>(null);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [attendance, setAttendance] = useState<CoachAttendance[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [assessments, setAssessments] = useState<ClassAssessment[]>([]);
  const [houseResults, setHouseResults] = useState<HouseResult[]>([]);
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [profileStatus, setProfileStatus] = useState<StartupStatus>(OPEN_ACCESS ? "ready" : "loading");
  const [dataStatus, setDataStatus] = useState<StartupStatus>("loading");
  const [live, setLive] = useState(false);

  const schoolIdRef = useRef<string | null>(null);
  const coachIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    coachIdsRef.current = new Set(coaches.map((c) => c.id));
  }, [coaches]);

  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const toastSeq = useRef(0);
  const toast = useCallback((text: string) => {
    // ref-based id so the updater stays pure (Strict Mode double-invokes updaters)
    const id = (toastSeq.current += 1);
    setToasts((t) => [...t, { id, text }]);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  // ---- sign-in off: remember which view this device picked ----
  useEffect(() => {
    if (!OPEN_ACCESS) return;
    setViewer(readStoredViewer());
    setViewerRead(true);
  }, []);

  // ---- admin and school sign-in: is a KLUTCH admin or the school signed in here? ----
  useEffect(() => {
    if (!(OPEN_ACCESS && (ADMIN_SIGN_IN || SCHOOL_SIGN_IN))) return;
    let cancelled = false;

    async function check() {
      let found: { email: string; role: "admin" | "school" } | null = null;
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
          if (profile?.role === "admin" || profile?.role === "school") found = { email: user.email ?? profile.role, role: profile.role };
        }
      } catch {
        // Offline or Supabase unreachable: treated as not signed in.
      }
      if (cancelled) return;
      setSignedIn(found);
      setSignInChecked(true);
    }

    check();
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setSignedIn(null);
      // Not awaited inside the callback: Supabase calls from here can deadlock.
      else if (event === "SIGNED_IN" || event === "USER_UPDATED") setTimeout(check, 0);
    });
    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [supabase]);

  // ---- sign-in on: load the user's profile (role, coach_id, school_id) ----
  useEffect(() => {
    if (OPEN_ACCESS) return;
    let cancelled = false;

    async function loadProfile() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) {
        if (isAuthRetryableFetchError(userError)) {
          setProfileStatus((prev) => (prev === "ready" ? prev : "error"));
        } else {
          // Signed out (here or in another tab), or the session ran out.
          window.location.assign("/login");
        }
        return;
      }

      setUserEmail(user.email ?? null);

      const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (cancelled) return;
      if (error || !profile) {
        console.error("Failed to load profile:", error ?? "no profile row");
        // This reruns on every token refresh; a failed rerun shouldn't take
        // away a session that has already loaded.
        setProfileStatus((prev) => (prev === "ready" ? prev : error ? "error" : "no-profile"));
        return;
      }

      setActualRole(profile.role);
      setActualCoachId(profile.coach_id ?? "");
      setProfileStatus("ready");
    }

    loadProfile();

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") window.location.assign("/login");
      else loadProfile();
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [supabase]);

  // ---- initial load: the programme's school and everything under it ----
  useEffect(() => {
    let cancelled = false;

    async function load() {
      const schoolRows = await selectAllPages((a, b) => supabase.from("schools").select("*").order("id").range(a, b));
      if (cancelled) return;
      const mappedSchools = schoolRows.map(mapSchool);
      const programmeSchool = mappedSchools.find((s) => s.name === PROGRAMME.schoolName) ?? null;
      setSchools(mappedSchools);
      setSchool(programmeSchool);
      if (!programmeSchool) {
        setDataStatus("no-programme");
        return;
      }
      schoolIdRef.current = programmeSchool.id;
      const sid = programmeSchool.id;

      const [coachRows, slotRows, sessionRows, attendanceRows, eventRows, assessmentRows, resultRows, requestRows] = await Promise.all([
        selectAllPages((a, b) => supabase.from("coaches").select("*").eq("assigned_school_id", sid).order("id").range(a, b)),
        selectAllPages((a, b) => supabase.from("timetable_slots").select("*").eq("school_id", sid).order("id").range(a, b)),
        selectAllPages((a, b) => supabase.from("pet_sessions").select("*").eq("school_id", sid).order("id").range(a, b)),
        selectAllPages((a, b) => supabase.from("coach_attendance").select("*").order("id").range(a, b)),
        selectAllPages((a, b) => supabase.from("school_events").select("*").eq("school_id", sid).order("id").range(a, b)),
        selectAllPages((a, b) => supabase.from("class_assessments").select("*").eq("school_id", sid).order("id").range(a, b)),
        selectAllPages((a, b) => supabase.from("house_results").select("*").eq("school_id", sid).order("id").range(a, b)),
        // Row-level security returns these to admins only.
        selectAllPages((a, b) => supabase.from("access_requests").select("*").order("created_at", { ascending: false }).range(a, b)),
      ]);
      if (cancelled) return;

      const mappedCoaches = coachRows.map(mapCoach);
      const ids = new Set(mappedCoaches.map((c) => c.id));
      setCoaches(mappedCoaches);
      setSlots(slotRows.map(mapSlot));
      setSessions(sessionRows.map(mapSession));
      setAttendance(attendanceRows.map(mapCoachAttendance).filter((a) => ids.has(a.coachId)));
      setEvents(eventRows.map(mapEvent));
      setAssessments(assessmentRows.map(mapAssessment));
      setHouseResults(resultRows.map(mapHouseResult));
      setRequests(requestRows.map(mapRequest));
      setDataStatus("ready");
      // Catch up with the session sheet now rather than at the next minute;
      // what it changes arrives through the live updates below.
      fetch("/api/sheet-pull", { method: "POST" }).catch(() => {});
    }

    load().catch((err) => {
      if (!cancelled) {
        console.error("Failed to load data from Supabase:", err);
        setDataStatus("error");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // ---- live updates: merge other people's changes in as they happen ----
  useEffect(() => {
    const merge =
      <R extends { id: string }, T extends { id: string }>(
        setList: React.Dispatch<React.SetStateAction<T[]>>,
        map: (row: R) => T,
        belongs: (row: R) => boolean
      ) =>
      (payload: RealtimePostgresChangesPayload<R>) => {
        if (payload.eventType === "DELETE") {
          const id = payload.old.id;
          setList((prev) => prev.filter((item) => item.id !== id));
        } else if (belongs(payload.new)) {
          const item = map(payload.new);
          setList((prev) => upsertById(prev, item));
        }
      };
    const table = (name: keyof Tables) => ({ event: "*", schema: "public", table: name }) as const;
    const inSchool = (row: { school_id: string }) => row.school_id === schoolIdRef.current;

    const channel = supabase
      .channel("klutch-live")
      .on<Tables["pet_sessions"]["Row"]>("postgres_changes", table("pet_sessions"), merge(setSessions, mapSession, inSchool))
      .on<Tables["timetable_slots"]["Row"]>("postgres_changes", table("timetable_slots"), merge(setSlots, mapSlot, inSchool))
      .on<Tables["coaches"]["Row"]>(
        "postgres_changes",
        table("coaches"),
        merge(setCoaches, mapCoach, (row) => row.assigned_school_id === schoolIdRef.current)
      )
      .on<Tables["coach_attendance"]["Row"]>(
        "postgres_changes",
        table("coach_attendance"),
        merge(setAttendance, mapCoachAttendance, (row) => coachIdsRef.current.has(row.coach_id))
      )
      .on<Tables["school_events"]["Row"]>("postgres_changes", table("school_events"), merge(setEvents, mapEvent, inSchool))
      .on<Tables["class_assessments"]["Row"]>("postgres_changes", table("class_assessments"), merge(setAssessments, mapAssessment, inSchool))
      .on<Tables["house_results"]["Row"]>("postgres_changes", table("house_results"), merge(setHouseResults, mapHouseResult, inSchool))
      .on<Tables["access_requests"]["Row"]>("postgres_changes", table("access_requests"), merge(setRequests, mapRequest, () => true))
      .subscribe((s) => setLive(s === "SUBSCRIBED"));

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  // Every save shows on screen straight away. When the database doesn't save
  // it, the caller undoes the change and this says so.
  const saveFailed = useCallback(
    (what: string, error: PostgrestError | null) => {
      console.error(`Couldn't ${what}:`, error ?? "no row was changed");
      // A request that never reached the database comes back without an error code.
      toast(
        error && !error.code
          ? `Couldn't ${what}. Check your connection and try again.`
          : `Couldn't ${what}. Refresh the page and try again.`
      );
    },
    [toast]
  );

  // Changes fields on one row at once, then saves them. An update that changes
  // no row has failed too: that's how row-level security refuses one.
  const saveUpdate = useCallback(
    async <T extends { id: string }>(
      what: string,
      setList: React.Dispatch<React.SetStateAction<T[]>>,
      item: T | undefined,
      changes: Partial<T>,
      send: () => PromiseLike<{ data: unknown[] | null; error: PostgrestError | null }>
    ) => {
      if (!item) return false;
      const previous: Partial<T> = {};
      for (const key of Object.keys(changes) as (keyof T)[]) previous[key] = item[key];
      setList((list) => list.map((x) => (x.id === item.id ? { ...x, ...changes } : x)));
      const { data, error } = await send();
      if (!error && data?.length) return true;
      setList((list) => revertIfUnchanged(list, item.id, changes, previous));
      saveFailed(what, error);
      return false;
    },
    [saveFailed]
  );

  const updateSession = useCallback(
    (id: string, patch: SessionPatch) => {
      const changes = { ...patch };
      // A reason only explains a session that didn't go ahead as planned.
      if (changes.status === "Done" || changes.status === "Not reported") changes.reason = null;
      const row: Tables["pet_sessions"]["Update"] = {};
      for (const [key, value] of Object.entries(changes) as [keyof SessionPatch, unknown][]) {
        (row as Record<string, unknown>)[SESSION_COLUMNS[key]] = value;
      }
      return saveUpdate("save the session", setSessions, sessions.find((s) => s.id === id), changes, () =>
        supabase.from("pet_sessions").update(row).eq("id", id).select("id")
      );
    },
    [sessions, supabase, saveUpdate]
  );

  // A session added by hand. Like a row added to the session sheet, it has a
  // date, class, sport and coaches, and a period only if one is given; it
  // appears in the sheet on its next sync.
  const addExtraSession = useCallback(
    async (x: ExtraSession) => {
      const week = teachingWeek(x.date);
      if (!school || !week) return false;
      const taken = new Set(sessions.map((s) => s.code));
      let code: string;
      if (x.period) {
        const base = `${sessionCode(x.date, x.period, x.groupLabel)}-X`;
        let n = 1;
        while (taken.has(`${base}${n}`)) n += 1;
        code = `${base}${n}`;
      } else {
        const base = `${PROGRAMME.code}-${x.date.replace(/-/g, "")}-${x.groupLabel.replace(/[^A-Za-z0-9]/g, "")}`;
        code = base;
        for (let n = 2; taken.has(code); n++) code = `${base}-${n}`;
      }
      const { data, error } = await supabase
        .from("pet_sessions")
        .insert({
          code,
          school_id: school.id,
          slot_id: null,
          date: x.date,
          period: x.period,
          start_time: x.period ? PERIODS[x.period].start : null,
          end_time: x.period ? PERIODS[x.period].end : null,
          group_label: x.groupLabel,
          grade: gradeOf(x.groupLabel),
          teaching_week: week,
          block: blockOf(week),
          week_in_block: weekInBlock(week),
          sport: x.sport,
          activity: x.activity,
          coach_id: x.coachId,
          assistant_coach_id: x.assistantCoachId,
        })
        .select("*")
        .single();
      if (error) {
        saveFailed("add the session", error);
        return false;
      }
      setSessions((prev) => upsertById(prev, mapSession(data)));
      return true;
    },
    [school, sessions, supabase, saveFailed]
  );

  const addCoach = useCallback(
    async (c: CoachPatch & { name: string }) => {
      if (!school) return false;
      const temp: Coach = {
        id: nid("co"),
        phone: "",
        status: "Active",
        sport: null,
        qualification: null,
        experienceYears: null,
        specialisation: null,
        joiningDate: null,
        endDate: null,
        fullName: null,
        headline: null,
        bio: null,
        qualifications: [],
        achievements: [],
        photoUrl: null,
        teamOrder: null,
        ...c,
        assignedSchoolId: school.id,
      };
      setCoaches((prev) => [...prev, temp]);
      const { data, error } = await supabase
        .from("coaches")
        .insert({
          phone: "",
          ...toColumns<CoachPatch, Tables["coaches"]["Update"]>(c, COACH_COLUMNS),
          name: c.name,
          assigned_school_id: school.id,
        })
        .select("*")
        .single();
      if (error) {
        setCoaches((prev) => prev.filter((x) => x.id !== temp.id));
        saveFailed("add the coach", error);
        return false;
      }
      setCoaches((prev) => swapTemp(prev, temp.id, mapCoach(data)));
      return true;
    },
    [school, supabase, saveFailed]
  );

  const updateCoach = useCallback(
    (id: string, patch: CoachPatch) =>
      saveUpdate("save the coach", setCoaches, coaches.find((c) => c.id === id), patch, () =>
        supabase
          .from("coaches")
          .update(toColumns<CoachPatch, Tables["coaches"]["Update"]>(patch, COACH_COLUMNS))
          .eq("id", id)
          .select("id")
      ),
    [coaches, supabase, saveUpdate]
  );

  // A first mark for a day that is still saving, so a quick second tap can
  // wait for its real id instead of being dropped.
  const savingMarks = useRef(new Map<string, Promise<CoachAttendance | null>>());

  const setAttendanceMark = useCallback(
    async (coachId: string, date: string, mark: AttendanceMark) => {
      const key = `${coachId}|${date}`;
      let existing = attendance.find((a) => a.coachId === coachId && a.date === date);
      const saving = savingMarks.current.get(key);
      if (saving) existing = (await saving) ?? undefined;
      else if (existing && isTempId(existing.id)) return false;

      if (mark === null) {
        if (!existing) return true;
        setAttendance((prev) => prev.filter((a) => a.id !== existing.id));
        const { data, error } = await supabase.from("coach_attendance").delete().eq("id", existing.id).select("id");
        if (!error && data.length) return true;
        setAttendance((prev) => upsertById(prev, existing));
        saveFailed("clear the attendance", error);
        return false;
      }

      if (existing) {
        return saveUpdate("save attendance", setAttendance, existing, { status: mark }, () =>
          supabase.from("coach_attendance").update({ status: mark }).eq("id", existing.id).select("id")
        );
      }
      const temp: CoachAttendance = { id: nid("at"), coachId, date, status: mark };
      setAttendance((prev) => [...prev, temp]);
      const insert = (async () => {
        const { data, error } = await supabase
          .from("coach_attendance")
          .insert({ coach_id: coachId, date, status: mark })
          .select("*")
          .single();
        if (error) {
          setAttendance((prev) => prev.filter((a) => a.id !== temp.id));
          saveFailed("save attendance", error);
          return null;
        }
        const saved = mapCoachAttendance(data);
        setAttendance((prev) => swapTemp(prev, temp.id, saved));
        return saved;
      })();
      savingMarks.current.set(key, insert);
      const saved = await insert;
      savingMarks.current.delete(key);
      return saved !== null;
    },
    [attendance, supabase, saveUpdate, saveFailed]
  );

  const addEvent = useCallback(
    async (e: EventInput) => {
      if (!school) return false;
      const temp: SchoolEvent = { ...e, id: nid("ev"), schoolId: school.id };
      setEvents((prev) => [...prev, temp]);
      const { data, error } = await supabase
        .from("school_events")
        .insert({
          ...toColumns<EventInput, Tables["school_events"]["Insert"]>(e, EVENT_COLUMNS),
          school_id: school.id,
        })
        .select("*")
        .single();
      if (error) {
        setEvents((prev) => prev.filter((x) => x.id !== temp.id));
        saveFailed("add the event", error);
        return false;
      }
      setEvents((prev) => swapTemp(prev, temp.id, mapEvent(data)));
      return true;
    },
    [school, supabase, saveFailed]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<EventInput>) =>
      saveUpdate("save the event", setEvents, events.find((e) => e.id === id), patch, () =>
        supabase
          .from("school_events")
          .update(toColumns<Partial<EventInput>, Tables["school_events"]["Update"]>(patch, EVENT_COLUMNS))
          .eq("id", id)
          .select("id")
      ),
    [events, supabase, saveUpdate]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      const existing = events.find((e) => e.id === id);
      if (!existing || isTempId(id)) return false;
      setEvents((prev) => prev.filter((e) => e.id !== id));
      const { data, error } = await supabase.from("school_events").delete().eq("id", id).select("id");
      if (!error && data.length) return true;
      setEvents((prev) => upsertById(prev, existing));
      saveFailed("delete the event", error);
      return false;
    },
    [events, supabase, saveFailed]
  );

  const setHouses = useCallback(
    async (houses: string[]) => {
      if (!school) return false;
      const before = school;
      setSchool({ ...school, houses });
      const { data, error } = await supabase.from("schools").update({ houses }).eq("id", school.id).select("id");
      if (!error && data.length) return true;
      setSchool(before);
      saveFailed("save the houses", error);
      return false;
    },
    [school, supabase, saveFailed]
  );

  // Approving goes through /api/invite-user (it creates the account); turning a
  // request down is a plain update an admin's row-level access allows.
  const rejectRequest = useCallback(
    (id: string, note: string | null) => {
      const changes = { status: "Rejected" as const, note, reviewedAt: new Date().toISOString() };
      return saveUpdate("turn the request down", setRequests, requests.find((r) => r.id === id), changes, () =>
        supabase
          .from("access_requests")
          .update({ status: "Rejected", note, reviewed_at: changes.reviewedAt })
          .eq("id", id)
          .eq("status", "Pending")
          .select("id")
      );
    },
    [requests, supabase, saveUpdate]
  );

  // Coaches in name order ("Coach 2" before "Coach 10"), everywhere.
  const sortedCoaches = useMemo(
    () => [...coaches].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    [coaches]
  );

  // The school and the coaches see the current team only. An inactive coach is
  // left off every list and off the sessions they took; the other coach on such
  // a session stays and is shown as its coach. Admins see everyone.
  const teamOnly = role !== "admin";
  const shownCoaches = useMemo(
    () => (teamOnly ? sortedCoaches.filter((c) => c.status === "Active") : sortedCoaches),
    [teamOnly, sortedCoaches]
  );
  const shownSessions = useMemo(() => {
    if (!teamOnly) return sessions;
    const gone = new Set(coaches.filter((c) => c.status !== "Active").map((c) => c.id));
    if (!gone.size) return sessions;
    const keep = (id: string | null) => (id && !gone.has(id) ? id : null);
    return sessions.map((s) => {
      const lead = keep(s.coachId);
      const assist = keep(s.assistantCoachId);
      if (lead === s.coachId && assist === s.assistantCoachId) return s;
      return { ...s, coachId: lead ?? assist, assistantCoachId: lead ? assist : null };
    });
  }, [teamOnly, sessions, coaches]);

  const coachName = useCallback(
    (id: string | null) => (id ? (coaches.find((c) => c.id === id)?.name ?? "Unknown coach") : "Unassigned"),
    [coaches]
  );
  const schoolName = useCallback((id: string) => schools.find((s) => s.id === id)?.name ?? "—", [schools]);

  // The coach whose sessions the coach view shows: the signed-in coach, the
  // one picked on the start screen, or (for an admin previewing) any coach.
  const viewerCoachId = OPEN_ACCESS ? (viewer?.coachId ?? "") : actualCoachId;
  const currentCoachId =
    (role === "coach" ? viewerCoachId : "") || previewCoachId || viewerCoachId || shownCoaches[0]?.id || "";

  const status: StartupStatus = (() => {
    if (profileStatus !== "ready") return profileStatus;
    if (dataStatus !== "ready") return dataStatus;
    if (!viewerRead || !signInChecked) return "loading";
    // A device left on a coach who has since gone inactive picks again, and
    // one left on the admin or school view without its sign-in.
    if (
      OPEN_ACCESS &&
      (!viewerAllowed || (viewer!.role === "coach" && !coaches.some((c) => c.id === viewer!.coachId && c.status === "Active")))
    ) {
      return "choose";
    }
    return "ready";
  })();

  const value = useMemo<StoreShape>(
    () => ({
      role,
      actualRole: OPEN_ACCESS ? role : actualRole,
      setRole,
      openAccess: OPEN_ACCESS,
      adminSignIn: ADMIN_SIGN_IN,
      chooseView,
      switchView,
      active,
      setActive,
      currentCoachId,
      setCurrentCoachId: setPreviewCoachId,
      userEmail: OPEN_ACCESS ? (signedIn?.email ?? null) : userEmail,
      signedInRole: OPEN_ACCESS ? (signedIn?.role ?? null) : null,
      signOut,
      school,
      schools,
      coaches: shownCoaches,
      slots,
      sessions: shownSessions,
      attendance,
      events,
      assessments,
      houseResults,
      requests,
      status,
      live,
      updateSession,
      addExtraSession,
      addCoach,
      updateCoach,
      setAttendance: setAttendanceMark,
      addEvent,
      updateEvent,
      deleteEvent,
      setHouses,
      rejectRequest,
      coachName,
      schoolName,
      toasts,
      toast,
      dismissToast,
    }),
    [
      role,
      actualRole,
      setRole,
      chooseView,
      switchView,
      active,
      currentCoachId,
      userEmail,
      signedIn,
      signOut,
      school,
      schools,
      shownCoaches,
      slots,
      shownSessions,
      attendance,
      events,
      assessments,
      houseResults,
      requests,
      status,
      live,
      updateSession,
      addExtraSession,
      addCoach,
      updateCoach,
      setAttendanceMark,
      addEvent,
      updateEvent,
      deleteEvent,
      setHouses,
      rejectRequest,
      coachName,
      schoolName,
      toasts,
      toast,
      dismissToast,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used within StoreProvider");
  return v;
}
