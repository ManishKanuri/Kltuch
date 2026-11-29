import { NextResponse } from "next/server";
import { importSheet, type ImportRequest } from "@/lib/sheet-import";
import { serviceClient, sheetAuthorised } from "@/lib/supabase/admin";

// Edits made in the Google Sheet, sent by its script (integrations/google-sheets).
// Server-only: it writes with the secret key, so it answers only requests
// carrying SHEETS_EXPORT_TOKEN.
export const dynamic = "force-dynamic";

const MAX_ROWS = 5000;

export async function POST(request: Request) {
  if (!sheetAuthorised(request)) return NextResponse.json({ error: "Not authorised" }, { status: 401 });

  let body: ImportRequest;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The sheet sent something that isn't JSON." }, { status: 400 });
  }
  if (!Array.isArray(body?.rows) || !Array.isArray(body?.presentIds) || body.rows.length > MAX_ROWS || body.presentIds.length > MAX_ROWS) {
    return NextResponse.json({ error: "The sheet's request is missing its rows." }, { status: 400 });
  }
  const lastSyncedAt = typeof body.lastSyncedAt === "string" && !Number.isNaN(Date.parse(body.lastSyncedAt)) ? body.lastSyncedAt : null;

  try {
    const result = await importSheet(serviceClient(), {
      rows: body.rows,
      presentIds: body.presentIds.filter((id): id is string => typeof id === "string"),
      lastSyncedAt,
      dryRun: body.dryRun === true,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("sheet-import", err);
    return NextResponse.json({ error: "The dashboard couldn't apply the sheet's changes. It will try again on the next sync." }, { status: 500 });
  }
}
