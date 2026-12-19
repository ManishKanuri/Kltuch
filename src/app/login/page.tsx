"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OPEN_ACCESS, SCHOOL_SIGN_IN, VIEW_KEY } from "@/lib/access";
import { PROGRAMME } from "@/lib/programme";
import { createClient } from "@/lib/supabase/client";
import { AuthButton, AuthCard, AuthField, AuthFrame, AuthMessage } from "@/components/auth";

// With admin and school sign-in (src/lib/access.ts) this is where KLUTCH
// admins and the school sign in; the coach views open without an account.
// With sign-in on for everyone it is everyone's way in.

/**
 * With admin and school sign-in, only admin accounts and the school's account
 * sign in here: anyone else is signed out again. Returns an error to show, or
 * null after opening the account's view.
 */
async function enterSignedIn(router: ReturnType<typeof useRouter>): Promise<string | null> {
  if (OPEN_ACCESS) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = user ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle() : { data: null };
    const role = profile?.role === "admin" || (SCHOOL_SIGN_IN && profile?.role === "school") ? profile.role : null;
    if (!role) {
      await supabase.auth.signOut({ scope: "local" });
      return SCHOOL_SIGN_IN
        ? "This account isn't a KLUTCH admin or the school’s account. Coaches open their view without signing in."
        : "This account isn't a KLUTCH admin. The school and coach views open without signing in.";
    }
    try {
      window.localStorage.setItem(VIEW_KEY, JSON.stringify({ role, coachId: null }));
    } catch {
      // Private windows can refuse storage; the start screen asks again.
    }
  }
  router.replace("/");
  router.refresh();
  return null;
}

type Mode = "signin" | "set-password" | "forgot" | "forgot-sent";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  // An activation (invite) link or a reset link opens this page to set a password.
  const [linkKind, setLinkKind] = useState<"invite" | "recovery">("invite");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // From the link itself (expired, already used), separate from form errors.
  const [linkError, setLinkError] = useState<string | null>(null);
  // The view picked on the start screen (/login?view=school), for the title.
  const [view, setView] = useState<string | null>(null);
  useEffect(() => setView(new URLSearchParams(window.location.search).get("view")), []);
  const signInTitle = !OPEN_ACCESS
    ? "Login to Your Account"
    : !SCHOOL_SIGN_IN || view === "admin"
      ? "KLUTCH admin sign-in"
      : view === "school"
        ? "School sign-in"
        : "KLUTCH SportsEd sign-in";

  useEffect(() => {
    const supabase = createClient();

    // Activation and reset links put tokens (or an error) in the URL hash,
    // which only browser code can read. Parse it and call setSession()
    // ourselves: relying on the client's automatic detection depends on
    // timing, and updateUser() below needs a real session behind it.
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.slice(1));
    if (params.get("error")) {
      setLinkError(
        params.get("error_code") === "otp_expired"
          ? "That link has expired or was already used. Ask a KLUTCH admin to send a new one."
          : params.get("error_description")?.replace(/\+/g, " ") ?? "That link is no longer valid."
      );
    } else if (params.get("access_token")) {
      const type = params.get("type");
      const access_token = params.get("access_token")!;
      const refresh_token = params.get("refresh_token") ?? "";
      supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
        if (error) {
          setLinkError("That link is no longer valid. Ask a KLUTCH admin to send a new one.");
        } else if (type === "invite" || type === "recovery" || type === "signup") {
          setLinkKind(type === "recovery" ? "recovery" : "invite");
          setMode("set-password");
          // Keep the tokens out of the address bar and the history.
          window.history.replaceState(null, "", "/login");
        } else {
          router.replace("/");
        }
      });
    }

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setLinkKind("recovery");
        setMode("set-password");
      }
    });
    return () => subscription.subscription.unsubscribe();
  }, [router]);

  function go(next: Mode) {
    setError(null);
    setMode(next);
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setLoading(false);
      setError(
        error.code === "invalid_credentials"
          ? "That email and password don't match. Check them, or use Forgot password."
          : error.code === "user_banned"
            ? "This account has been deactivated. Ask a KLUTCH admin if you need access again."
            : error.message
      );
      return;
    }
    const refused = await enterSignedIn(router);
    setLoading(false);
    if (refused) setError(refused);
  }

  async function setNewPassword(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setError(null);
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    if (error) {
      setLoading(false);
      setError(error.code === "same_password" ? "Choose a password different from your old one." : error.message);
      return;
    }
    const refused = await enterSignedIn(router);
    setLoading(false);
    if (refused) {
      setMode("signin");
      setError(refused);
    }
  }

  async function sendReset(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "Couldn't send the link. Try again.");
      setMode("forgot-sent");
    } catch {
      setError("Couldn't send the link. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFrame>
      {mode === "signin" && (
        <AuthCard title={signInTitle} sub={OPEN_ACCESS && SCHOOL_SIGN_IN && view === "school" ? PROGRAMME.displayName : undefined}>
          <form onSubmit={signIn} className="space-y-4">
            {linkError && <AuthMessage tone="error">{linkError}</AuthMessage>}
            <AuthField icon="user" label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} />
            <AuthField icon="lock" label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
            {error && <AuthMessage tone="error">{error}</AuthMessage>}
            <AuthButton busy={loading}>{loading ? "Signing in…" : "Login"}</AuthButton>
            <div className="flex justify-end">
              <button type="button" onClick={() => go("forgot")} className="text-[15px] font-semibold text-[#0050C8] underline underline-offset-2">
                Forgot password?
              </button>
            </div>
          </form>
          {OPEN_ACCESS ? (
            <p className="mt-5 border-t border-line pt-4 text-center text-[15px] text-content">
              {SCHOOL_SIGN_IN ? "A coach?" : "Not an admin?"}{" "}
              <Link href="/" className="font-bold text-[#0050C8] underline underline-offset-2">
                {SCHOOL_SIGN_IN ? "Open the coach view" : "Open the school or coach view"}
              </Link>
            </p>
          ) : (
            <p className="mt-5 border-t border-line pt-4 text-center text-[15px] text-content">
              New to the portal?{" "}
              <Link href="/request-access" className="font-bold text-[#0050C8] underline underline-offset-2">
                Request access
              </Link>
            </p>
          )}
        </AuthCard>
      )}

      {mode === "set-password" && (
        <AuthCard
          title={linkKind === "invite" ? "Activate your account" : "Set a new password"}
          sub={linkKind === "invite" ? "Your access is approved. Choose a password to finish." : "Choose a new password for your account."}
        >
          <form onSubmit={setNewPassword} className="space-y-4">
            <AuthField
              icon="lock"
              label="New password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              placeholder="New password (at least 8 characters)"
              value={password}
              onChange={setPassword}
            />
            <AuthField icon="lock" label="Confirm password" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={setConfirm} />
            {error && <AuthMessage tone="error">{error}</AuthMessage>}
            <AuthButton busy={loading}>{loading ? "Saving…" : linkKind === "invite" ? "Activate and continue" : "Save and continue"}</AuthButton>
          </form>
        </AuthCard>
      )}

      {mode === "forgot" && (
        <AuthCard title="Forgot your password?" sub="We'll email you a link to set a new one.">
          <form onSubmit={sendReset} className="space-y-4">
            <AuthField icon="mail" label="Email address" type="email" autoComplete="email" value={email} onChange={setEmail} />
            {error && <AuthMessage tone="error">{error}</AuthMessage>}
            <AuthButton busy={loading}>{loading ? "Sending…" : "Send reset link"}</AuthButton>
          </form>
          <p className="mt-5 text-center">
            <button type="button" onClick={() => go("signin")} className="text-[15px] font-semibold text-[#0050C8] underline underline-offset-2">
              Back to login
            </button>
          </p>
        </AuthCard>
      )}

      {mode === "forgot-sent" && (
        <AuthCard title="Check your email">
          <AuthMessage tone="info">
            If {email.trim() || "that email"} has an account, a link to set a new password is on its way. It works once and expires in an hour.
          </AuthMessage>
          <p className="mt-5 text-center">
            <button type="button" onClick={() => go("signin")} className="text-[15px] font-semibold text-[#0050C8] underline underline-offset-2">
              Back to login
            </button>
          </p>
        </AuthCard>
      )}
    </AuthFrame>
  );
}
