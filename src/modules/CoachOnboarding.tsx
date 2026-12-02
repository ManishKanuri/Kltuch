"use client";

// Coach Onboarding (deck page 5), admin only: the coaches, their sport,
// school, dates and status. A coach's sport decides which sessions they take.

import { useMemo, useState } from "react";
import { useStore, type CoachPatch } from "@/lib/store";
import { shortDay, todayISO } from "@/lib/dates";
import { PROGRAMME } from "@/lib/programme";
import { SPORTS, type Coach, type CoachStatus, type Sport } from "@/lib/types";
import {
  Avatar,
  Card,
  Empty,
  Field,
  FilterBar,
  FilterSelect,
  IconButton,
  Modal,
  ModalHeader,
  Note,
  PageHeader,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  SportPill,
  StatTile,
  StatusPill,
  Table,
  Td,
  Th,
  THead,
  TileRow,
  Tr,
} from "@/components/ui";
import { ALL, exportXlsx } from "./shared";

export default function CoachOnboarding() {
  const { coaches, schools, updateCoach, toast } = useStore();
  const today = todayISO();
  const [sport, setSport] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Coach | "new" | null>(null);

  const shown = useMemo(
    () =>
      coaches.filter(
        (c) =>
          (sport === ALL || (c.sport ?? "none") === sport) &&
          (status === ALL || c.status === status) &&
          (!q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()))
      ),
    [coaches, sport, status, q]
  );
  const schoolName = (id: string) => schools.find((s) => s.id === id)?.name.replace(PROGRAMME.schoolName, "Johnson Grammar School") ?? "—";

  async function toggle(c: Coach) {
    const next: CoachStatus = c.status === "Active" ? "Inactive" : "Active";
    if (next === "Inactive" && !window.confirm(`Mark ${c.name} inactive? Their sessions keep them as coach until you change it in Session Management or the session sheet.`)) return;
    if (await updateCoach(c.id, { status: next, endDate: next === "Inactive" ? (c.endDate ?? today) : null })) {
      toast(`${c.name} marked ${next.toLowerCase()}`);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="user-plus"
        title="Coach Onboarding"
        sub="Manage coach registration, school allocation and employment status."
        actions={
          <>
            <SecondaryButton
              icon="download"
              onClick={() =>
                exportXlsx(`KLUTCH coaches ${today}.xlsx`, [
                  {
                    sheet: "Coaches",
                    rows: [
                      ["Coach", "Sport", "Phone", "Qualification", "Experience (years)", "Specialisation", "School", "Joining date", "End date", "Status"],
                      ...coaches.map((c) => [c.name, c.sport, c.phone, c.qualification, c.experienceYears, c.specialisation, schoolName(c.assignedSchoolId), c.joiningDate, c.endDate, c.status]),
                    ],
                  },
                ])
              }
            >
              Export (Excel)
            </SecondaryButton>
            <PrimaryButton icon="plus" onClick={() => setEditing("new")}>
              Add coach
            </PrimaryButton>
          </>
        }
      />

      <TileRow cols={3}>
        <StatTile label="Active coaches" value={coaches.filter((c) => c.status === "Active").length} icon="users" tone="blue" />
        <StatTile label="Inactive coaches" value={coaches.filter((c) => c.status === "Inactive").length} icon="pause" tone="orange" />
        <StatTile label="Partner schools" value={new Set(coaches.map((c) => c.assignedSchoolId)).size || 1} icon="building" tone="green" />
      </TileRow>

      <FilterBar actions={<SearchInput value={q} onChange={setQ} placeholder="Search coach by name" label="Search coaches" />}>
        <FilterSelect label="Sport" value={sport} onChange={setSport} options={[{ value: ALL, label: "All sports" }, ...SPORTS.map((s) => ({ value: s, label: s })), { value: "none", label: "No sport set" }]} />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: ALL, label: "All statuses" },
            { value: "Active", label: "Active" },
            { value: "Inactive", label: "Inactive" },
          ]}
        />
      </FilterBar>

      <Card className="overflow-hidden">
        <Table className="rounded-none">
          <THead>
            <Th>S. No.</Th>
            <Th>Coach</Th>
            <Th>Sport</Th>
            <Th>Assigned school</Th>
            <Th>Joining date</Th>
            <Th>Status</Th>
            <Th>End date</Th>
            <Th align="center">Actions</Th>
          </THead>
          <tbody>
            {shown.map((c, i) => (
              <Tr key={c.id} faded={c.status !== "Active"}>
                <Td className="text-muted">{i + 1}</Td>
                <Td>
                  <span className="flex items-center gap-3">
                    <Avatar name={c.name} size={42} index={i} photo={c.photoUrl} />
                    <span>
                      <span className="block text-[16px] font-extrabold">{c.name}</span>
                      <span className="text-[12.5px] text-muted">{c.phone || "No phone yet"}</span>
                    </span>
                  </span>
                </Td>
                <Td>
                  <SportPill sport={c.sport} />
                </Td>
                <Td>{schoolName(c.assignedSchoolId)}</Td>
                <Td>{c.joiningDate ? shortDay(c.joiningDate) : <span className="text-muted">—</span>}</Td>
                <Td>
                  <StatusPill value={c.status} />
                </Td>
                <Td>{c.endDate ? shortDay(c.endDate) : <span className="text-muted">—</span>}</Td>
                <Td align="center">
                  <span className="inline-flex gap-1">
                    <IconButton icon="edit" label={`Edit ${c.name}`} onClick={() => setEditing(c)} />
                    <IconButton
                      icon="power"
                      label={c.status === "Active" ? `Mark ${c.name} inactive` : `Mark ${c.name} active`}
                      tone={c.status === "Active" ? "danger" : "good"}
                      onClick={() => toggle(c)}
                    />
                  </span>
                </Td>
              </Tr>
            ))}
            {shown.length === 0 && <Empty cols={8}>No coaches match these filters.</Empty>}
          </tbody>
        </Table>
      </Card>
      <Note>
        Who takes each session (Coach 1 leads, Coach 2 assists) comes from the session sheet. Change it there or in Session Management;
        both stay in step. A coach needs to be here before their name can be used in the sheet.
      </Note>

      {editing && <CoachDialog coach={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CoachDialog({ coach, onClose }: { coach: Coach | null; onClose: () => void }) {
  const { addCoach, updateCoach, toast } = useStore();
  const [form, setForm] = useState({
    name: coach?.name ?? "",
    phone: coach?.phone ?? "",
    sport: (coach?.sport ?? "") as Sport | "",
    qualification: coach?.qualification ?? "",
    experienceYears: coach?.experienceYears?.toString() ?? "",
    specialisation: coach?.specialisation ?? "",
    joiningDate: coach?.joiningDate ?? "",
    endDate: coach?.endDate ?? "",
    fullName: coach?.fullName ?? "",
    headline: coach?.headline ?? "",
    bio: coach?.bio ?? "",
    qualifications: (coach?.qualifications ?? []).join("\n"),
    achievements: (coach?.achievements ?? []).join("\n"),
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    const name = form.name.trim();
    if (!name) return toast("Enter the coach's name.");
    const years = form.experienceYears.trim() === "" ? null : Number(form.experienceYears);
    if (years !== null && (!Number.isInteger(years) || years < 0 || years > 60)) return toast("Experience should be a whole number of years.");
    if (form.endDate && form.joiningDate && form.endDate < form.joiningDate) return toast("The end date can't be before the joining date.");
    const lines = (text: string) =>
      text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
    const qualifications = lines(form.qualifications);
    const achievements = lines(form.achievements);
    if (qualifications.length > 12 || achievements.length > 12) return toast("Keep qualifications and achievements to 12 lines each.");
    const patch: CoachPatch & { name: string } = {
      name,
      phone: form.phone.trim(),
      sport: form.sport || null,
      qualification: form.qualification.trim() || null,
      experienceYears: years,
      specialisation: form.specialisation.trim() || null,
      joiningDate: form.joiningDate || null,
      endDate: form.endDate || null,
      fullName: form.fullName.trim() || null,
      headline: form.headline.trim() || null,
      bio: form.bio.trim() || null,
      qualifications,
      achievements,
    };
    setSaving(true);
    const ok = coach ? await updateCoach(coach.id, patch) : await addCoach(patch);
    setSaving(false);
    if (!ok) return;
    toast(coach ? `${name} saved` : `${name} added`);
    onClose();
  }

  return (
    <Modal onClose={onClose} className="max-w-2xl" label={coach ? `Edit ${coach.name}` : "Add a coach"}>
      <ModalHeader title={coach ? `Edit ${coach.name}` : "Add a coach"} sub="Everything but the dates shows to the school on Coaches." onClose={onClose} />
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Name" hint="As the session sheet writes it in COACH 1 and COACH 2.">
          <input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={80} className="k-field" />
        </Field>
        <Field label="Full name">
          <input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={80} placeholder="Tholla Kannarao" className="k-field" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Headline">
            <input
              value={form.headline}
              onChange={(e) => set("headline", e.target.value)}
              maxLength={120}
              placeholder="Certified Basketball Coach | TBA State Referee"
              className="k-field"
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="About">
            <textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} maxLength={600} rows={3} className="k-field" />
          </Field>
        </div>
        <Field label="Phone">
          <input value={form.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" maxLength={20} placeholder="+91 98xxx xxxxx" className="k-field" />
        </Field>
        <Field label="Sport" hint="Decides which classes the coach takes each block.">
          <select value={form.sport} onChange={(e) => set("sport", e.target.value)} className="k-field">
            <option value="">Not set</option>
            {SPORTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Main qualification" hint="Shown in tables.">
          <input value={form.qualification} onChange={(e) => set("qualification", e.target.value)} maxLength={80} placeholder="B.P.Ed" className="k-field" />
        </Field>
        <Field label="Experience (years)">
          <input type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => set("experienceYears", e.target.value)} className="k-field" />
        </Field>
        <Field label="Core expertise" hint="Separate with commas.">
          <input
            value={form.specialisation}
            onChange={(e) => set("specialisation", e.target.value)}
            maxLength={200}
            placeholder="Skill development, team play"
            className="k-field"
          />
        </Field>
        <Field label="Qualifications" hint="One per line.">
          <textarea value={form.qualifications} onChange={(e) => set("qualifications", e.target.value)} rows={3} className="k-field" />
        </Field>
        <Field label="Achievements" hint="One per line.">
          <textarea value={form.achievements} onChange={(e) => set("achievements", e.target.value)} rows={3} className="k-field" />
        </Field>
        <Field label="Joining date" hint="Sessions before this date go to other coaches.">
          <input type="date" value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} className="k-field" />
        </Field>
        <Field label="End date" hint="Leave empty while the coach is with KLUTCH.">
          <input type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} className="k-field" />
        </Field>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon="save" onClick={save} disabled={saving}>
          {saving ? "Saving…" : coach ? "Save" : "Add coach"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}
