import { NextResponse } from "next/server";
import { pullSheet, pullStatus } from "@/lib/sheet-pull";
import { serviceClient } from "@/lib/supabase/admin";

// The dashboard reading the session sheet (src/lib/sheet-pull.ts).
//   POST: pull now. The database calls it every minute and the dashboard when
//         it opens. It needs no secret: it only reads the sheet, and it runs at
//         most every 20 seconds however often it's called.
//   GET:  when the sheet was last read and which rows couldn't be loaded.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const noStore = { "Cache-Control": "no-store" };

export async function POST() {
  const sheetId = process.env.SHEET_ID;
  if (!sheetId) return NextResponse.json({ error: "SHEET_ID isn't set." }, { status: 503, headers: noStore });
  try {
    const result = await pullSheet(serviceClient(), sheetId);
    return NextResponse.json(result ?? { skipped: true }, { headers: noStore });
  } catch (err) {
    console.error("sheet-pull", err);
    return NextResponse.json({ error: "The sheet couldn't be read. The dashboard tries again in a minute." }, { status: 500, headers: noStore });
  }
}

export async function GET() {
  try {
    return NextResponse.json(await pullStatus(serviceClient()), { headers: noStore });
  } catch (err) {
    console.error("sheet-pull status", err);
    return NextResponse.json({ error: "The sync status couldn't be read." }, { status: 500, headers: noStore });
  }
}
