"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PROGRAMME } from "@/lib/programme";
import { AuthButton, AuthCard, AuthField, AuthFrame, AuthMessage } from "@/components/auth";
import { Icon } from "@/components/icons";

// Anyone can ask for access; a KLUTCH admin approves each request in User
// Management, which emails the person an activation link.
export default function RequestAccessPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [school, setSchool] = useState("");
  const [website, setWebsite] = useState(""); // left empty by people; bots fill it in
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (website) return setSent(true);
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("request_access", {
      p_full_name: fullName.trim(),
      p_email: email.trim(),
      p_school_name: school.trim(),
    });
    setBusy(false);
    if (error) {
      setError(error.code === "22023" || error.code === "54000" ? error.message : "Couldn't send the request. Check your connection and try again.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthFrame>
        <div className="rounded-3xl border border-line/70 bg-surface px-6 py-8 text-center shadow-[0_20px_50px_-24px_rgba(1,24,53,0.35)] sm:px-8">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-[5px] border-[#5BC21E] text-[#5BC21E]">
            <Icon name="check" size={40} strokeWidth={3} />
          </span>
          <h1 className="mt-4 text-[1.875rem] font-black leading-tight text-klutch-navy">Registration Submitted!</h1>
          <p className="mt-2 text-[16px] text-content">Thank you for requesting access to the KLUTCH SportsEd Portal.</p>

          <ol className="mt-6 grid grid-cols-3 items-start gap-2 rounded-2xl border border-line px-3 py-4">
            {(
              [
                ["clipboard", "Request received", true],
                ["user", "Under review", false],
                ["mail", "Access details via email", false],
              ] as const
            ).map(([icon, label, done], i) => (
              <li key={label} className="relative flex flex-col items-center gap-2">
                {i > 0 && <span aria-hidden className="absolute right-1/2 top-6 h-[2px] w-full -translate-y-1/2 bg-[#C9D6EC]" />}
                <span
                  className={`relative flex h-12 w-12 items-center justify-center rounded-full ${done ? "bg-klutch-blue text-white" : "bg-[#9AA6B8] text-white"}`}
                >
                  <Icon name={icon} size={22} />
                </span>
                <span className={`text-[13.5px] font-bold leading-tight ${done ? "text-[#0050C8]" : "text-muted"}`}>{label}</span>
              </li>
            ))}
          </ol>

          <div className="mt-5 text-left">
            <AuthMessage tone="info">
              Our team will review your request and email your account activation link to {email.trim() || "you"} within 1–2 working days.
            </AuthMessage>
          </div>
          <Link
            href="/login"
            className="mx-auto mt-6 flex h-14 w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#0E5BE8] to-[#0A47C2] text-[18px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(0,70,200,0.9)]"
          >
            Back to Login <Icon name="arrow-right" size={20} strokeWidth={2.2} />
          </Link>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <AuthCard title="Welcome to KLUTCH SportsEd" sub="Request portal access">
        <form onSubmit={submit} className="space-y-4">
          <AuthField icon="user" label="Full name" autoComplete="name" value={fullName} onChange={setFullName} />
          <AuthField icon="mail" label="Email address" type="email" autoComplete="email" value={email} onChange={setEmail} />
          <AuthField icon="building" label="School name" autoComplete="organization" placeholder={`School name (e.g. ${PROGRAMME.shortName})`} value={school} onChange={setSchool} />
          <label aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            Website
            <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
          {error && <AuthMessage tone="error">{error}</AuthMessage>}
          <AuthButton busy={busy}>{busy ? "Sending…" : "Request Access"}</AuthButton>
          <p className="text-center text-[14px] italic text-muted">Our team will review your request and email your account activation link.</p>
        </form>
        <p className="mt-5 border-t border-line pt-4 text-center text-[15px] text-content">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-[#0050C8] underline underline-offset-2">
            Log in
          </Link>
        </p>
      </AuthCard>
    </AuthFrame>
  );
}
