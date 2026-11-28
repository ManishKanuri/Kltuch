import { NextResponse } from "next/server";
import { appUrl, emailError, requireAdmin, serviceClient } from "@/lib/supabase/admin";

// Server-only: gives someone access. An admin approves an access request (or
// adds a person directly); this creates their account with the role the
// admin chose and emails them an activation link to set a password. The
// service-role key is used only after the caller is confirmed as an admin.
export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (admin.refusal) return admin.refusal;

  const body = (await request.json()) as {
    email?: string;
    role?: "admin" | "coach" | "school";
    coachId?: string;
    schoolId?: string;
    fullName?: string;
    requestId?: string; // the access request being approved, if any
  };
  const email = body.email?.trim().toLowerCase();
  const { role, coachId, schoolId, fullName, requestId } = body;

  if (!email || !role) return NextResponse.json({ error: "Email and role are required." }, { status: 400 });
  if (!["admin", "coach", "school"].includes(role)) return NextResponse.json({ error: "Unknown role." }, { status: 400 });
  if (role === "coach" && !coachId) return NextResponse.json({ error: "Pick which coach this is." }, { status: 400 });
  if (role === "school" && !schoolId) return NextResponse.json({ error: "Pick the school." }, { status: 400 });

  const db = serviceClient();

  if (requestId) {
    const { data: req } = await db.from("access_requests").select("status,email").eq("id", requestId).single();
    if (!req || req.status !== "Pending") return NextResponse.json({ error: "That request has already been handled." }, { status: 409 });
  }

  const { data, error } = await db.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${appUrl(request)}/login`,
    data: { full_name: fullName ?? null },
  });
  if (error) return NextResponse.json({ error: emailError(error) }, { status: 400 });

  // The role is set here, by code that has verified an admin is asking, never
  // from metadata the invited person could edit.
  const { error: profileError } = await db.from("profiles").insert({
    id: data.user.id,
    role,
    coach_id: role === "coach" ? coachId! : null,
    school_id: role === "school" ? schoolId! : null,
    full_name: fullName?.trim() || null,
  });
  if (profileError) {
    // Remove the half-made account so the admin can simply try again.
    await db.auth.admin.deleteUser(data.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  if (requestId) {
    await db
      .from("access_requests")
      .update({ status: "Approved", role, reviewed_by: admin.userId, reviewed_at: new Date().toISOString() })
      .eq("id", requestId);
  }

  return NextResponse.json({ userId: data.user.id, email: data.user.email });
}
