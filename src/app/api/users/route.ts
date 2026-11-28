import { NextResponse } from "next/server";
import { appUrl, emailError, requireAdmin, serviceClient } from "@/lib/supabase/admin";
import type { PortalUser, Role } from "@/lib/types";

// Server-only: the portal's accounts for User Management. Admin only.

export async function GET() {
  const admin = await requireAdmin();
  if (admin.refusal) return admin.refusal;
  const db = serviceClient();

  const { data: list, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { data: profiles } = await db.from("profiles").select("*");
  const now = Date.now();

  const users: PortalUser[] = list.users.map((u) => {
    const p = profiles?.find((x) => x.id === u.id);
    const banned = !!u.banned_until && Date.parse(u.banned_until) > now;
    return {
      id: u.id,
      email: u.email ?? "",
      name: p?.full_name ?? (u.user_metadata?.full_name as string | undefined) ?? null,
      role: p?.role ?? null,
      coachId: p?.coach_id ?? null,
      schoolId: p?.school_id ?? null,
      status: banned ? "Inactive" : u.last_sign_in_at ? "Active" : "Invited",
      lastSignIn: u.last_sign_in_at ?? null,
      createdAt: u.created_at,
    };
  });
  return NextResponse.json({ users, me: admin.userId });
}

type Action =
  | { action: "deactivate" | "reactivate" | "resend"; userId: string }
  | { action: "role"; userId: string; role: Role; coachId?: string; schoolId?: string };

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (admin.refusal) return admin.refusal;
  const body = (await request.json()) as Action;
  const db = serviceClient();

  const { data: found, error: findError } = await db.auth.admin.getUserById(body.userId);
  if (findError || !found.user) return NextResponse.json({ error: "That account no longer exists." }, { status: 404 });
  const user = found.user;
  const self = user.id === admin.userId;

  switch (body.action) {
    case "deactivate": {
      if (self) return NextResponse.json({ error: "You can't deactivate your own account." }, { status: 400 });
      // A ban stops sign-in and refreshes; about a hundred years, until reactivated.
      const { error } = await db.auth.admin.updateUserById(user.id, { ban_duration: "876000h" });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    case "reactivate": {
      const { error } = await db.auth.admin.updateUserById(user.id, { ban_duration: "none" });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    case "resend": {
      // Someone who never signed in gets their activation email again; anyone
      // else gets a link to set a new password. Both land on /login.
      const redirectTo = `${appUrl(request)}/login`;
      const { error } = user.last_sign_in_at
        ? await db.auth.resetPasswordForEmail(user.email!, { redirectTo })
        : await db.auth.admin.inviteUserByEmail(user.email!, { redirectTo });
      if (error) {
        if (error.code === "email_exists" || error.code === "user_already_exists") {
          const retry = await db.auth.resetPasswordForEmail(user.email!, { redirectTo });
          if (!retry.error) return NextResponse.json({ ok: true });
        }
        return NextResponse.json({ error: emailError(error) }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }
    case "role": {
      const { role, coachId, schoolId } = body;
      if (!["admin", "coach", "school"].includes(role)) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
      if (self && role !== "admin") return NextResponse.json({ error: "You can't remove your own admin access." }, { status: 400 });
      if (role === "coach" && !coachId) return NextResponse.json({ error: "Pick which coach this is." }, { status: 400 });
      if (role === "school" && !schoolId) return NextResponse.json({ error: "Pick the school." }, { status: 400 });
      const { error } = await db.from("profiles").upsert({
        id: user.id,
        role,
        coach_id: role === "coach" ? coachId! : null,
        school_id: role === "school" ? schoolId! : null,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    default:
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }
}
