"use client";

// How a session is shown and recorded, the same on every screen. Admins
// record what happened; coaches and the school see a read-only summary (the
// school never sees KLUTCH's remarks).

import { Fragment, useMemo, useState } from "react";
import { useStore, type SessionPatch } from "@/lib/store";
import { shortDay, timeLabel, todayISO } from "@/lib/dates";
import { HOLIDAYS, REASONS, REPORT_STATUSES, classLabel, curriculumDrills, reasonSide, sectionOf } from "@/lib/programme";
import { SPORTS, type Coach, type Session, type SessionStatus, type Sport } from "@/lib/types";
import { statusLabel, STATUS_PILL_VALUE } from "@/modules/shared";
import { Icon } from "./icons";
import { Field, Modal, ModalHeader, PrimaryButton, SecondaryButton, SportPill, StatusPill } from "./ui";

/** "10:05–10:45", or "" for a session without set times (most sheet sessions). */
export const timeRange = (s: Session) => (s.startTime && s.endTime ? `${timeLabel(s.startTime)}–${timeLabel(s.endTime)}` : "");

/** The period and time, when the session has them. */
export const periodLabel = (s: Session) => (s.period ? `P${s.period}${timeRange(s) ? ` ${timeRange(s)}` : ""}` : "");

/** What was taught: the drill or activity from the session sheet, else the planned lesson. */
export function LessonLine({ s, className = "" }: { s: Session; className?: string }) {
  if (s.activity) return <span className={className}>{s.activity}</span>;
  if (!s.lesson) return <span className={`text-muted ${className}`}>No activity recorded</span>;
  return (
    <span className={className}>
      <span className="mr-1 font-bold text-accent">{s.curriculumCode}</span> – {s.lesson}
    </span>
  );
}

/** "Kanna + Sujatha": the lead coach, then the assisting coach. */
export function coachesLabel(s: Session, coachName: (id: string | null) => string, none = "No coach") {
  const names = [s.coachId, s.assistantCoachId].filter((id): id is string => !!id).map((id) => coachName(id));
  return names.length ? names.join(" + ") : none;
}

/** The coaches as text, an inactive one lighter (only admins ever see one). */
export function CoachNames({ s, none = "No coach" }: { s: Session; none?: string }) {
  const { coaches } = useStore();
  const ids = [s.coachId, s.assistantCoachId].filter((id): id is string => !!id);
  if (!ids.length) return <span className="text-muted">{none}</span>;
  return (
    <>
      {ids.map((id, i) => {
        const c = coaches.find((x) => x.id === id);
        const inactive = c?.status === "Inactive";
        return (
          <Fragment key={id}>
            {i > 0 && " + "}
            <span className={inactive ? "text-faint" : ""} title={inactive ? `${c?.name} is inactive` : undefined}>
              {c?.name ?? "Unknown coach"}
            </span>
          </Fragment>
        );
      })}
    </>
  );
}

/** A coach in a select: "Vinay (Basketball, inactive)". */
export const coachOption = (c: Coach) => {
  const notes = [c.sport, c.status === "Active" ? null : "inactive"].filter(Boolean);
  return notes.length ? `${c.name} (${notes.join(", ")})` : c.name;
};

/** Drills to suggest for a sport: the curriculum's, then any already recorded. */
export function useDrillSuggestions(sport: Sport | "" | null) {
  const { sessions } = useStore();
  return useMemo(() => {
    if (!sport) return [];
    const used = sessions.filter((s) => s.sport === sport && s.activity).map((s) => s.activity!.trim());
    return [...new Set([...curriculumDrills(sport), ...used.sort()])];
  }, [sessions, sport]);
}

export function SessionStatusPill({ s, today }: { s: Session; today: string }) {
  const label = statusLabel(s, today);
  return <StatusPill value={STATUS_PILL_VALUE[label] ?? label} label={label} />;
}

const needsReason = (status: SessionStatus) => status === "Not Done" || status === "Cancelled" || status === "Postponed";

const STATUS_CHOICE: Record<Exclude<SessionStatus, "Not reported">, { label: string; tone: string }> = {
  Done: { label: "Completed", tone: "border-[#4CAF50] bg-[#E3F5E6] text-[#16733A]" },
  Postponed: { label: "Postponed", tone: "border-[#FF9F2E] bg-[#FFF0DC] text-[#A65800]" },
  Cancelled: { label: "Cancelled", tone: "border-[#F05252] bg-[#FDE8E8] text-[#C42828]" },
  "Not Done": { label: "Not done", tone: "border-[#F05252] bg-[#FDE8E8] text-[#C42828]" },
  Holiday: { label: "Holiday", tone: "border-[#7C8AA5] bg-[#EEF1F6] text-[#34405A]" },
};

/** Where and when a session is, in one line. */
function SessionSub({ s }: { s: Session }) {
  return (
    <>
      {classLabel(s.grade, s.groupLabel)}, section {sectionOf(s.groupLabel)}, {shortDay(s.date)}
      {s.period ? `, ${periodLabel(s)}` : ""}
    </>
  );
}

export function RecordDialog({
  session,
  onClose,
  initialStatus,
}: {
  session: Session;
  onClose: () => void;
  initialStatus?: SessionStatus;
}) {
  const { updateSession, coaches, toast } = useStore();
  const [status, setStatus] = useState<SessionStatus>(initialStatus ?? session.status);
  const [reason, setReason] = useState(session.reason ?? "");
  const [actualDate, setActualDate] = useState(session.actualDate ?? "");
  const [students, setStudents] = useState(session.studentsPresent?.toString() ?? "");
  const [remarks, setRemarks] = useState(session.remarks ?? "");
  const [coachId, setCoachId] = useState(session.coachId ?? "");
  const [assistantId, setAssistantId] = useState(session.assistantCoachId ?? "");
  const [activity, setActivity] = useState(session.activity ?? "");
  const [sport, setSport] = useState<Sport | "">(session.sport ?? "");
  const drills = useDrillSuggestions(sport);
  const [saving, setSaving] = useState(false);
  const holiday = HOLIDAYS[session.date];

  async function save() {
    if (needsReason(status) && !reason) return toast("Pick a reason, so the school can see why.");
    const count = students.trim() === "" ? null : Number(students);
    if (count !== null && (!Number.isInteger(count) || count < 0 || count > 300)) {
      return toast("Students taking part should be a whole number up to 300.");
    }
    if (saving) return;
    const patch: SessionPatch = {
      status,
      reason: needsReason(status) ? reason : null,
      actualDate: status === "Not reported" ? null : actualDate || null,
      studentsPresent: status === "Done" ? count : null,
      remarks: remarks.trim() || null,
      coachId: coachId || null,
      assistantCoachId: assistantId || null,
      activity: activity.trim() || null,
    };
    // A session that moves to another sport no longer follows its planned lesson.
    if (sport && sport !== session.sport) Object.assign(patch, { sport, curriculumCode: null, lesson: null });
    setSaving(true);
    const ok = await updateSession(session.id, patch);
    setSaving(false);
    if (!ok) return;
    toast(
      status === "Not reported"
        ? `Record cleared for ${session.groupLabel} on ${shortDay(session.date)}`
        : `${session.groupLabel} on ${shortDay(session.date)} saved as ${status === "Done" ? "completed" : status.toLowerCase()}`
    );
    onClose();
  }

  return (
    <Modal onClose={onClose} className="max-w-xl" label={`Record ${session.groupLabel}`}>
      <ModalHeader title={`Record ${session.groupLabel}`} sub={<SessionSub s={session} />} onClose={onClose} />
      <div className="space-y-5 px-6 py-5">
        <div className="flex flex-wrap items-center gap-2 text-[14.5px] text-content">
          <SportPill sport={session.sport} />
          <LessonLine s={session} />
        </div>
        {holiday && (
          <p className="rounded-xl bg-[#FFF0DC] px-3 py-2 text-[14px] text-[#7A4100]">
            {holiday} falls on this day. Check whether the school is open.
          </p>
        )}

        <fieldset>
          <legend className="mb-2 text-[14px] font-bold text-content">What happened?</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {REPORT_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                aria-pressed={status === st}
                className={`rounded-xl border-[1.5px] px-3 py-2.5 text-[15px] font-bold transition-colors ${
                  status === st ? STATUS_CHOICE[st].tone : "border-line text-muted hover:border-klutch-blue/60 hover:text-content"
                }`}
              >
                {STATUS_CHOICE[st].label}
              </button>
            ))}
          </div>
          {session.status !== "Not reported" && (
            <button
              type="button"
              onClick={() => setStatus("Not reported")}
              className="mt-2 text-[13px] font-bold text-muted underline-offset-2 hover:text-content hover:underline"
            >
              Clear the record
            </button>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          {needsReason(status) && (
            <Field label="Why?">
              <select value={reason} onChange={(e) => setReason(e.target.value)} className="k-field">
                <option value="">Pick a reason…</option>
                {/* A reason typed into the session sheet keeps its own wording. */}
                {session.reason && !REASONS.some((r) => r.label === session.reason) && <option value={session.reason}>{session.reason}</option>}
                {REASONS.map((r) => (
                  <option key={r.label} value={r.label}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {status === "Done" && (
            <Field label="Students taking part">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={300}
                value={students}
                onChange={(e) => setStudents(e.target.value)}
                placeholder="e.g. 28"
                className="k-field"
              />
            </Field>
          )}
          {status !== "Not reported" && (
            <Field label={status === "Postponed" ? "New date, if known" : "Held on a different date?"}>
              <input type="date" value={actualDate} onChange={(e) => setActualDate(e.target.value)} className="k-field" />
            </Field>
          )}
          <Field label="Coach 1 (leads)">
            <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className="k-field">
              <option value="">No coach</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {coachOption(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Coach 2 (assists)">
            <select value={assistantId} onChange={(e) => setAssistantId(e.target.value)} className="k-field">
              <option value="">No second coach</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {coachOption(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Sport">
            <select value={sport} onChange={(e) => setSport(e.target.value as Sport | "")} className="k-field">
              {!session.sport && <option value="">To confirm</option>}
              {SPORTS.map((sp) => (
                <option key={sp}>{sp}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Drill or activity">
          <input
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            maxLength={80}
            placeholder={drills[0] ? `e.g. ${drills[0]}` : "e.g. Reaction Drills"}
            list="record-drills"
            className="k-field"
          />
          <datalist id="record-drills">
            {drills.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>

        <Field label="Remarks">
          <textarea
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="For KLUTCH only. The school never sees these."
            className="k-field"
          />
        </Field>

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton icon="save" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

/** A session's details for people who view but don't record. */
export function SessionDetails({ session, onClose, showRemarks }: { session: Session; onClose: () => void; showRemarks: boolean }) {
  const { coachName } = useStore();
  const today = todayISO();
  const rows: [string, React.ReactNode][] = [
    ["Status", <SessionStatusPill key="s" s={session} today={today} />],
    ["Sport", <SportPill key="sp" sport={session.sport} />],
    ["Activity", <LessonLine key="l" s={session} />],
    ["Coaches", coachesLabel(session, coachName)],
    ["Week", `Week ${session.teachingWeek} of the programme`],
  ];
  if (session.reason) rows.push(["Reason", `${session.reason} (${reasonSide(session.reason)} side)`]);
  if (session.actualDate) rows.push([session.status === "Postponed" ? "New date" : "Held on", shortDay(session.actualDate)]);
  if (session.studentsPresent !== null) rows.push(["Students taking part", session.studentsPresent]);
  if (showRemarks && session.remarks) rows.push(["Remarks", session.remarks]);
  return (
    <Modal onClose={onClose} className="max-w-lg" label={session.groupLabel}>
      <ModalHeader title={session.groupLabel} sub={<SessionSub s={session} />} onClose={onClose} />
      <dl className="divide-y divide-line px-6 py-2">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 py-3 text-[14.5px]">
            <dt className="font-semibold text-muted">{k}</dt>
            <dd className="text-content">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center gap-2 px-6 pb-5 text-[13px] text-muted">
        <Icon name="lock" size={15} /> KLUTCH admins record sessions.
      </p>
    </Modal>
  );
}
