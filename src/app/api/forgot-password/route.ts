import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/supabase/admin";

// "Forgot password?" on the sign-in page. Sent from the server so the reset
// link carries its tokens in the URL (any browser can open it), and answered
// the same way for every email so it can't reveal who has an account.
export async function POST(request: Request) {
  const { email } = (await request.json()) as { email?: string };
  const clean = email?.trim().toLowerCase();
  if (!clean || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, flowType: "implicit" },
  });
  const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: `${appUrl(request)}/login` });
  if (error?.code === "over_email_send_rate_limit") {
    return NextResponse.json({ error: "Too many reset emails right now. Try again in an hour." }, { status: 429 });
  }
  return NextResponse.json({ ok: true });
}
