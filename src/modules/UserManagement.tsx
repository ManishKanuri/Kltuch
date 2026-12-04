"use client";

// User Management (deck page 4), admin only, once admins (or everyone) sign
// in (src/lib/access.ts). Nobody gets an account without an admin's approval:
// people ask on Request portal access (when everyone signs in), an admin
// approves them here with a role, and approval emails them an activation
// link. Admins can also add someone directly, another admin included.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { shortDay, todayISO } from "@/lib/dates";
import type { AccessRequest, PortalUser, Role } from "@/lib/types";
import { Icon } from "@/components/icons";
import {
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
  Pill,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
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

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", coach: "Coach", school: "School" };
const ROLE_HELP: Record<Role, string> = {
  admin: "Sees and changes everything. For KLUTCH founders and staff.",
  coach: "Views their own week, the sessions, curriculum and tournaments.",
  school: "Views the school's dashboard, sessions, curriculum, tournaments and coaches.",
};

const when = (iso: string | null) =>
  iso ? `${shortDay(iso.slice(0, 10))}, ${new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}` : "Never";

export default function UserManagement() {
  const { requests, coaches, schools, toast } = useStore();
  const [tab, setTab] = useState<"users" | "requests">("users");
  const [users, setUsers] = useState<PortalUser[]>([]);
  const [me, setMe] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [role, setRole] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [q, setQ] = useState("");
  const [granting, setGranting] = useState<AccessRequest | "new" | null>(null);
  const [editing, setEditing] = useState<PortalUser | null>(null);
  const [declining, setDeclining] = useState<AccessRequest | null>(null);
  const [showHandled, setShowHandled] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't load the users.");
      setUsers(data.users);
      setMe(data.me);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Couldn't load the users.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const pending = requests.filter((r) => r.status === "Pending");
  const shownRequests = showHandled ? requests : pending;
  const shownUsers = useMemo(
    () =>
      users
        .filter(
          (u) =>
            (role === ALL || (u.role ?? "none") === role) &&
            (status === ALL || u.status === status) &&
            (!q.trim() || `${u.name ?? ""} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase()))
        )
        .sort((a, b) => (a.name ?? a.email).localeCompare(b.name ?? b.email)),
    [users, role, status, q]
  );

  const linkedTo = (u: PortalUser) =>
    u.role === "coach"
      ? (coaches.find((c) => c.id === u.coachId)?.name ?? "Coach record missing")
      : u.role === "school"
        ? (schools.find((s) => s.id === u.schoolId)?.name ?? "School record missing")
        : u.role === "admin"
          ? "KLUTCH SportsEd"
          : "No access set";

  async function act(u: PortalUser, action: "deactivate" | "reactivate" | "resend") {
    if (action === "deactivate" && !window.confirm(`Deactivate ${u.email}? They're signed out and can't sign in until reactivated.`)) return;
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, action }),
    });
    const data = await res.json();
    if (!res.ok) return toast(data.error ?? "That didn't work. Try again.");
    toast(
      action === "deactivate"
        ? `${u.email} deactivated`
        : action === "reactivate"
          ? `${u.email} can sign in again`
          : u.status === "Invited"
            ? `Activation email sent again to ${u.email}`
            : `Password reset email sent to ${u.email}`
    );
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="users"
        title="User Management"
        sub="Approve access requests, assign roles and control who can sign in."
        actions={
          <>
            <SecondaryButton
              icon="download"
              onClick={() =>
                exportXlsx(`KLUTCH users ${todayISO()}.xlsx`, [
                  {
                    sheet: "Users",
                    rows: [
                      ["Name", "Email", "Role", "Linked to", "Status", "Last login"],
                      ...users.map((u) => [u.name, u.email, u.role ? ROLE_LABEL[u.role] : "", linkedTo(u), u.status, u.lastSignIn]),
                    ],
                  },
                  {
                    sheet: "Access requests",
                    rows: [
                      ["Requested", "Name", "Email", "School", "Status", "Role granted", "Note"],
                      ...requests.map((r) => [r.createdAt.slice(0, 10), r.fullName, r.email, r.schoolName, r.status, r.role ? ROLE_LABEL[r.role] : "", r.note]),
                    ],
                  },
                ])
              }
            >
              Export (Excel)
            </SecondaryButton>
            <PrimaryButton icon="plus" onClick={() => setGranting("new")}>
              Add user
            </PrimaryButton>
          </>
        }
      />

      <TileRow cols={4}>
        <StatTile label="Total users" value={users.length} icon="users" tone="blue" />
        <StatTile label="Active users" value={users.filter((u) => u.status === "Active").length} sub={`${users.filter((u) => u.status === "Invited").length} invited, not yet activated`} icon="check-circle" tone="green" />
        <StatTile label="Inactive users" value={users.filter((u) => u.status === "Inactive").length} icon="pause" tone="orange" />
        <StatTile label="Access requests" value={pending.length} sub="Waiting for approval" icon="mail" tone="purple" onClick={() => setTab("requests")} />
      </TileRow>

      <div role="tablist" aria-label="User Management" className="flex gap-2">
        {(
          [
            ["users", "Users"],
            ["requests", `Access requests${pending.length ? ` (${pending.length})` : ""}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`h-11 rounded-xl px-5 text-[15px] font-bold transition-colors ${
              tab === key ? "bg-klutch-blue text-white shadow-card" : "border border-line bg-surface text-content hover:border-klutch-blue"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "users" ? (
        <>
          <FilterBar actions={<SearchInput value={q} onChange={setQ} placeholder="Search by name or email" label="Search users" />}>
            <FilterSelect
              label="Role"
              value={role}
              onChange={setRole}
              options={[{ value: ALL, label: "All roles" }, ...(["admin", "coach", "school"] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] })), { value: "none", label: "No access set" }]}
            />
            <FilterSelect
              label="Status"
              value={status}
              onChange={setStatus}
              options={[ALL, "Active", "Invited", "Inactive"].map((s) => ({ value: s, label: s === ALL ? "All statuses" : s }))}
            />
          </FilterBar>
          <Card className="overflow-hidden">
            <Table className="rounded-none">
              <THead>
                <Th>S. No.</Th>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Linked to</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Last login</Th>
                <Th align="center">Actions</Th>
              </THead>
              <tbody>
                {shownUsers.map((u, i) => (
                  <Tr key={u.id}>
                    <Td className="text-muted">{i + 1}</Td>
                    <Td className="font-bold">
                      {u.name ?? <span className="font-normal text-muted">Not given</span>}
                      {u.id === me && <span className="ml-2 text-[12.5px] font-semibold text-accent">You</span>}
                    </Td>
                    <Td>{u.email}</Td>
                    <Td>{linkedTo(u)}</Td>
                    <Td>{u.role ? <StatusPill value={ROLE_LABEL[u.role]} /> : <Pill tone="grey">None</Pill>}</Td>
                    <Td>
                      <StatusPill value={u.status} label={u.status === "Invited" ? "Invited" : u.status} />
                    </Td>
                    <Td>{when(u.lastSignIn)}</Td>
                    <Td align="center">
                      <span className="inline-flex gap-1">
                        <IconButton icon="edit" label={`Change ${u.email}'s role`} onClick={() => setEditing(u)} />
                        <IconButton
                          icon="mail"
                          label={u.status === "Invited" ? `Send ${u.email} the activation email again` : `Send ${u.email} a password reset`}
                          onClick={() => act(u, "resend")}
                        />
                        {u.id !== me &&
                          (u.status === "Inactive" ? (
                            <IconButton icon="play" label={`Reactivate ${u.email}`} tone="good" onClick={() => act(u, "reactivate")} />
                          ) : (
                            <IconButton icon="pause" label={`Deactivate ${u.email}`} tone="danger" onClick={() => act(u, "deactivate")} />
                          ))}
                      </span>
                    </Td>
                  </Tr>
                ))}
                {!loading && shownUsers.length === 0 && <Empty cols={8}>{loadError ?? "No users match these filters."}</Empty>}
                {loading && <Empty cols={8}>Loading users…</Empty>}
              </tbody>
            </Table>
          </Card>
        </>
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5">
              <div>
                <h2 className="text-[1.25rem] font-extrabold text-content">{showHandled ? "All access requests" : "Waiting for approval"}</h2>
                <p className="text-[13.5px] text-muted">From the Request portal access page. Approving emails the person an activation link.</p>
              </div>
              <label className="flex items-center gap-2 text-[14px] font-semibold text-content">
                <input type="checkbox" checked={showHandled} onChange={(e) => setShowHandled(e.target.checked)} className="h-4 w-4 accent-klutch-blue" />
                Show approved and turned-down requests
              </label>
            </div>
            <Table className="rounded-none">
              <THead>
                <Th>Requested</Th>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>School</Th>
                <Th>Status</Th>
                <Th align="center">Actions</Th>
              </THead>
              <tbody>
                {shownRequests.map((r) => (
                  <Tr key={r.id}>
                    <Td>{when(r.createdAt)}</Td>
                    <Td className="font-bold">{r.fullName}</Td>
                    <Td>{r.email}</Td>
                    <Td>{r.schoolName ?? <span className="text-muted">Not given</span>}</Td>
                    <Td>
                      <StatusPill value={r.status} />
                      {r.status === "Approved" && r.role && <span className="ml-2 text-[13px] text-muted">as {ROLE_LABEL[r.role]}</span>}
                      {r.status === "Rejected" && r.note && <span className="ml-2 text-[13px] text-muted">{r.note}</span>}
                    </Td>
                    <Td align="center">
                      {r.status === "Pending" ? (
                        <span className="inline-flex gap-2">
                          <button
                            onClick={() => setGranting(r)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E3F5E6] px-3 text-[14px] font-bold text-[#16733A] hover:bg-[#d2efd6]"
                          >
                            <Icon name="check" size={16} strokeWidth={2.4} /> Approve
                          </button>
                          <button
                            onClick={() => setDeclining(r)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FDE8E8] px-3 text-[14px] font-bold text-[#C42828] hover:bg-[#fbd7d7]"
                          >
                            <Icon name="x" size={16} strokeWidth={2.4} /> Turn down
                          </button>
                        </span>
                      ) : (
                        <span className="text-[13px] text-muted">{r.reviewedAt ? when(r.reviewedAt) : "—"}</span>
                      )}
                    </Td>
                  </Tr>
                ))}
                {shownRequests.length === 0 && <Empty cols={6}>{showHandled ? "No access requests yet." : "No requests waiting. New ones appear here as they come in."}</Empty>}
              </tbody>
            </Table>
          </Card>
          <Note>
            Activation emails come from Supabase. Until an email sender is set up (Supabase &gt; Authentication &gt; Emails &gt; SMTP), they reach only
            your Supabase team, at most two an hour.
          </Note>
        </>
      )}

      {granting && (
        <GrantDialog
          request={granting === "new" ? null : granting}
          onClose={() => setGranting(null)}
          onDone={() => {
            setGranting(null);
            load();
          }}
        />
      )}
      {editing && (
        <RoleDialog
          user={editing}
          isMe={editing.id === me}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      )}
      {declining && <DeclineDialog request={declining} onClose={() => setDeclining(null)} />}
    </div>
  );
}

// ---------------- Dialogs ----------------
function RolePicker({
  role,
  setRole,
  coachId,
  setCoachId,
  schoolId,
  setSchoolId,
}: {
  role: Role;
  setRole: (r: Role) => void;
  coachId: string;
  setCoachId: (v: string) => void;
  schoolId: string;
  setSchoolId: (v: string) => void;
}) {
  const { coaches, schools } = useStore();
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-[14px] font-bold text-content">Role</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["admin", "coach", "school"] as Role[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              aria-pressed={role === r}
              className={`rounded-xl border-[1.5px] px-3 py-2.5 text-[15px] font-bold transition-colors ${
                role === r ? "border-klutch-blue bg-[#EAF2FF] text-[#0050C8]" : "border-line text-content hover:border-klutch-blue/60"
              }`}
            >
              {ROLE_LABEL[r]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13.5px] text-muted">{ROLE_HELP[role]}</p>
      </fieldset>
      {role === "coach" && (
        <Field label="Which coach is this?" hint="Links the account to the coach's record, so My Week shows their sessions.">
          <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className="k-field">
            <option value="">Pick a coach</option>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.sport ? ` (${c.sport})` : ""}
              </option>
            ))}
          </select>
        </Field>
      )}
      {role === "school" && (
        <Field label="Which school?">
          <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className="k-field">
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      )}
    </div>
  );
}

function GrantDialog({ request, onClose, onDone }: { request: AccessRequest | null; onClose: () => void; onDone: () => void }) {
  const { school, toast } = useStore();
  const [fullName, setFullName] = useState(request?.fullName ?? "");
  const [email, setEmail] = useState(request?.email ?? "");
  const [role, setRole] = useState<Role>("school");
  const [coachId, setCoachId] = useState("");
  const [schoolId, setSchoolId] = useState(school?.id ?? "");
  const [busy, setBusy] = useState(false);

  async function grant() {
    if (!email.trim()) return toast("Enter the email address.");
    if (role === "coach" && !coachId) return toast("Pick which coach this is.");
    setBusy(true);
    try {
      const res = await fetch("/api/invite-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim() || undefined,
          role,
          coachId: role === "coach" ? coachId : undefined,
          schoolId: role === "school" ? schoolId : undefined,
          requestId: request?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) return toast(data.error ?? "That didn't work. Try again.");
      toast(`Approved: activation email sent to ${email.trim()}`);
      onDone();
    } catch {
      toast("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} className="max-w-lg" label={request ? `Approve ${request.fullName}` : "Add a user"}>
      <ModalHeader
        title={request ? `Approve ${request.fullName}` : "Add a user"}
        sub={request ? `${request.email}${request.schoolName ? `, ${request.schoolName}` : ""}` : "They get an email with a link to activate their account."}
        onClose={onClose}
      />
      <div className="space-y-4 px-6 py-5">
        {!request && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name">
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={80} className="k-field" />
            </Field>
            <Field label="Email">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="k-field" />
            </Field>
          </div>
        )}
        <RolePicker role={role} setRole={setRole} coachId={coachId} setCoachId={setCoachId} schoolId={schoolId} setSchoolId={setSchoolId} />
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon={request ? "check" : "mail"} onClick={grant} disabled={busy}>
          {busy ? "Sending…" : request ? "Approve and send email" : "Send activation email"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}

function RoleDialog({ user, isMe, onClose, onDone }: { user: PortalUser; isMe: boolean; onClose: () => void; onDone: () => void }) {
  const { school, toast } = useStore();
  const [role, setRole] = useState<Role>(user.role ?? "school");
  const [coachId, setCoachId] = useState(user.coachId ?? "");
  const [schoolId, setSchoolId] = useState(user.schoolId ?? school?.id ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (isMe && role !== "admin") return toast("You can't remove your own admin access.");
    if (role === "coach" && !coachId) return toast("Pick which coach this is.");
    setBusy(true);
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, action: "role", role, coachId: role === "coach" ? coachId : undefined, schoolId: role === "school" ? schoolId : undefined }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return toast(data.error ?? "That didn't work. Try again.");
    toast(`${user.email} is now ${ROLE_LABEL[role].toLowerCase()}`);
    onDone();
  }

  return (
    <Modal onClose={onClose} className="max-w-lg" label={`Change ${user.email}'s role`}>
      <ModalHeader title="Change role" sub={user.email} onClose={onClose} />
      <div className="px-6 py-5">
        <RolePicker role={role} setRole={setRole} coachId={coachId} setCoachId={setCoachId} schoolId={schoolId} setSchoolId={setSchoolId} />
        <p className="mt-4 text-[13px] text-muted">The change applies the next time they open the dashboard.</p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon="save" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save role"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}

function DeclineDialog({ request, onClose }: { request: AccessRequest; onClose: () => void }) {
  const { rejectRequest, toast } = useStore();
  const [note, setNote] = useState("");
  async function decline() {
    if (await rejectRequest(request.id, note.trim() || null)) {
      toast(`Request from ${request.email} turned down`);
      onClose();
    }
  }
  return (
    <Modal onClose={onClose} className="max-w-md" label={`Turn down ${request.fullName}`}>
      <ModalHeader title="Turn down this request?" sub={`${request.fullName}, ${request.email}`} onClose={onClose} />
      <div className="space-y-3 px-6 py-5">
        <Field label="Note for the team (optional)" hint="Not sent to the person; it's kept with the request.">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Not part of the JGS programme" className="k-field" />
        </Field>
        <p className="text-[13.5px] text-muted">They get no email. If they ask again, a new request appears.</p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton icon="x" onClick={decline}>
          Turn down
        </PrimaryButton>
      </div>
    </Modal>
  );
}
