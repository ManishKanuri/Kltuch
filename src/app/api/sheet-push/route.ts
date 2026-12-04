import { NextResponse } from "next/server";
import { ADMIN_SIGN_IN, OPEN_ACCESS } from "@/lib/access";
import { pushAttendanceMark } from "@/lib/sheet-push";
import { requireAdmin, serviceClient } from "@/lib/supabase/admin";

// POST { coachId, date }: writes the coach's saved attendance mark for that
// date into the session sheet's Coach Attendance tab (src/lib/sheet-push.ts),
// and says which cell changed. It sends what the database holds, never a value
// from the request, so calling it can only copy a mark the dashboard already
// saved. Signed-in admins only.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const noStore = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(request: Request) {
  if (ADMIN_SIGN_IN || !OPEN_ACCESS) {
    const { refusal } = await requireAdmin();
    if (refusal) return refusal;
  }
  const body = (await request.json().catch(() => null)) as { coachId?: unknown; date?: unknown } | null;
  const coachId = typeof body?.coachId === "string" ? body.coachId : "";
  const date = typeof body?.date === "string" ? body.date : "";
  if (!UUID.test(coachId) || !DATE.test(date)) return NextResponse.json({ error: "Send a coachId and a date (YYYY-MM-DD)." }, { status: 400, headers: noStore });
  try {
    return NextResponse.json(await pushAttendanceMark(serviceClient(), coachId, date), { headers: noStore });
  } catch (err) {
    console.error("sheet-push", err);
    return NextResponse.json({ ok: false, reason: "failed", message: "Saved in the dashboard, but it couldn't be sent to the sheet." }, { status: 500, headers: noStore });
  }
}
