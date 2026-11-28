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
  const { coaches, schools, updateCoach, reassignBySport, toast } = useStore();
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
    if (next === "Inactive" && !window.confirm(`Mark ${c.name} inactive? Their upcoming sessions go to the other coaches of their sport when you assign by sport.`)) return;
    if (await updateCoach(c.id, { status: next, endDate: next === "Inactive" ? (c.endDate ?? today) : null })) {
      toast(`${c.name} marked ${next.toLowerCase()}`);
    }
  }

  async function assign() {
    if (!window.confirm("Give every upcoming session that isn't recorded yet its coach by sport? Coaches you changed by hand on those sessions are replaced.")) return;
    const n = await reassignBySport(today);
    if (n !== null) toast(n ? `${n} upcoming session${n === 1 ? "" : "s"} reassigned by sport` : "Every upcoming session already has its coach by sport");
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
            <SecondaryButton icon="refresh" onClick={assign}>
              Assign by sport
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
              <Tr key={c.id}>
                <Td className="text-muted">{i + 1}</Td>
                <Td>
                  <span className="flex items-center gap-3">
                    <Avatar name={c.name} size={42} index={i} />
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
        Coaches are assigned by sport: each block, a coach takes the classes playing their sport, and coaches who share a sport split
        those classes. After changing a coach&rsquo;s sport, dates or status, use Assign by sport to update upcoming sessions.
      </Note>

      {editing && <CoachDialog coach={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CoachDialog({ coach, onClose }: { coach: Coach | null; onClose: () => void }) {
  const { addCoach, updateCoach, reassignBySport, toast } = useStore();
  const [form, setForm] = useState({
    name: coach?.name ?? "",
    phone: coach?.phone ?? "",
    sport: (coach?.sport ?? "") as Sport | "",
    qualification: coach?.qualification ?? "",
    experienceYears: coach?.experienceYears?.toString() ?? "",
    specialisation: coach?.specialisation ?? "",
    joiningDate: coach?.joiningDate ?? "",
    endDate: coach?.endDate ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    const name = form.name.trim();
    if (!name) return toast("Enter the coach's name.");
    const years = form.experienceYears.trim() === "" ? null : Number(form.experienceYears);
    if (years !== null && (!Number.isInteger(years) || years < 0 || years > 60)) return toast("Experience should be a whole number of years.");
    if (form.endDate && form.joiningDate && form.endDate < form.joiningDate) return toast("The end date can't be before the joining date.");
    const patch: CoachPatch & { name: string } = {
      name,
      phone: form.phone.trim(),
      sport: form.sport || null,
      qualification: form.qualification.trim() || null,
      experienceYears: years,
      specialisation: form.specialisation.trim() || null,
      joiningDate: form.joiningDate || null,
      endDate: form.endDate || null,
    };
    // Anything that changes who takes which session.
    const affectsSessions =
      !coach || coach.sport !== patch.sport || coach.joiningDate !== patch.joiningDate || coach.endDate !== patch.endDate;
    setSaving(true);
    const ok = coach ? await updateCoach(coach.id, patch) : await addCoach(patch);
    setSaving(false);
    if (!ok) return;
    toast(coach ? `${name} saved` : `${name} added`);
    onClose();
    if (affectsSessions && patch.sport && window.confirm(`Update upcoming sessions so ${name} takes their ${patch.sport.toLowerCase()} classes now?`)) {
      const n = await reassignBySport(todayISO());
      if (n !== null) toast(`${n} upcoming session${n === 1 ? "" : "s"} reassigned by sport`);
    }
  }

  return (
    <Modal onClose={onClose} className="max-w-2xl" label={coach ? `Edit ${coach.name}` : "Add a coach"}>
      <ModalHeader title={coach ? `Edit ${coach.name}` : "Add a coach"} sub="Name, sport, qualifications and phone show to the school on Coaches." onClose={onClose} />
      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        <Field label="Name">
          <input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={80} className="k-field" />
        </Field>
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
        <Field label="Qualification">
          <input value={form.qualification} onChange={(e) => set("qualification", e.target.value)} maxLength={80} placeholder="B.P.Ed" className="k-field" />
        </Field>
        <Field label="Experience (years)">
          <input type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => set("experienceYears", e.target.value)} className="k-field" />
        </Field>
        <Field label="Specialisation">
          <input
            value={form.specialisation}
            onChange={(e) => set("specialisation", e.target.value)}
            maxLength={200}
            placeholder="Skill development, team play"
            className="k-field"
          />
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
