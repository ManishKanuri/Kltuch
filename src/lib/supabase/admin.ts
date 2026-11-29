import { timingSafeEqual } from "node:crypto";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { Database } from "./database.types";
import { createClient as createServerSupabase } from "./server";

// Server-only helpers for the admin API routes. The service-role client
// bypasses row-level security, so it is created only after requireAdmin has
// confirmed who is asking. Never import this from browser code.

export function serviceClient() {
  return createServiceClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

/** True when the request carries SHEETS_EXPORT_TOKEN: the Google Sheet's script. */
export function sheetAuthorised(request: Request) {
  const token = process.env.SHEETS_EXPORT_TOKEN;
  const sent = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!token || token.length < 24 || sent.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(sent), Buffer.from(token));
}

/** The signed-in admin making this request, or the response that refuses it. */
export async function requireAdmin(): Promise<{ userId: string; refusal?: never } | { refusal: NextResponse; userId?: never }> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { refusal: NextResponse.json({ error: "Sign in again to continue." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return { refusal: NextResponse.json({ error: "Only admins can do this." }, { status: 403 }) };
  return { userId: user.id };
}

/**
 * Where links in emails send people back to. It must also be in the project's
 * allowed redirect URLs (Supabase Auth settings).
 */
export const appUrl = (request: Request) => process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;

/** Supabase Auth email errors in plain words. */
export function emailError(error: { code?: string; message: string }) {
  switch (error.code) {
    case "email_exists":
    case "user_already_exists":
      return "This email already has an account. Find it in Users.";
    case "email_address_not_authorized":
      return "No email sender is set up yet, so activation emails can only go to your Supabase team. Set up a sender (Supabase > Authentication > Emails > SMTP) and approve again.";
    case "over_email_send_rate_limit":
      return "The hourly email limit was reached. Try again in an hour, or set up an email sender to raise it.";
    case "email_address_invalid":
      return "That email address can't receive mail. Check it with the person.";
    default:
      return /sending (invite|recovery|magic link) email/i.test(error.message)
        ? "The email couldn't be sent. Check the email sender in Supabase (Authentication > Emails > SMTP), then try again."
        : error.message;
  }
}
