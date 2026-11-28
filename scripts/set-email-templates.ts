// Brands the two emails Supabase sends: the activation email when an admin
// approves someone, and the password reset. Supabase only allows custom
// emails once a custom email sender (SMTP) is set up, so run this after that.
//
//   set -a && source .env.local && set +a && npx tsx scripts/set-email-templates.ts

const PROJECT = "zdwbgdfccpqjifljxqto";

const SETTINGS = {
  "mailer_subjects_invite": "Your KLUTCH SportsEd dashboard access is approved",
  "mailer_templates_invite_content": "<div style=\"font-family:Arial,Helvetica,sans-serif;background:#F4F7FC;padding:32px 16px\">\n  <div style=\"max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #DDE4EF\">\n    <div style=\"background:#011835;padding:20px 28px;color:#ffffff;font-size:22px;font-weight:800\">KLUTCH SportsEd\n      <div style=\"font-size:12px;font-weight:700;letter-spacing:.5px;margin-top:4px\"><span style=\"color:#FF8900\">SPORTS</span>.<span style=\"color:#2F86FF\">STRUCTURE</span>.<span style=\"color:#B3F000\">SCIENCE</span></div>\n    </div>\n    <div style=\"padding:28px\">\n      <h1 style=\"margin:0 0 12px;font-size:22px;color:#0D1B3E\">Your access is approved</h1>\n      <p style=\"margin:0 0 22px;font-size:15px;line-height:1.55;color:#475573\">A KLUTCH admin has approved your access to the KLUTCH SportsEd programme dashboard for Johnson Grammar School. Activate your account by choosing a password.</p>\n      <a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;background:#006CF6;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:13px 26px;border-radius:12px\">Activate my account</a>\n      <p style=\"margin:22px 0 0;font-size:13px;line-height:1.5;color:#66738F\">The link works once and expires in 24 hours. If it has expired, ask a KLUTCH admin to send a new one. If you didn't ask for access, you can ignore this email.</p>\n    </div>\n  </div>\n</div>",
  "mailer_subjects_recovery": "Set a new password for KLUTCH SportsEd",
  "mailer_templates_recovery_content": "<div style=\"font-family:Arial,Helvetica,sans-serif;background:#F4F7FC;padding:32px 16px\">\n  <div style=\"max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #DDE4EF\">\n    <div style=\"background:#011835;padding:20px 28px;color:#ffffff;font-size:22px;font-weight:800\">KLUTCH SportsEd\n      <div style=\"font-size:12px;font-weight:700;letter-spacing:.5px;margin-top:4px\"><span style=\"color:#FF8900\">SPORTS</span>.<span style=\"color:#2F86FF\">STRUCTURE</span>.<span style=\"color:#B3F000\">SCIENCE</span></div>\n    </div>\n    <div style=\"padding:28px\">\n      <h1 style=\"margin:0 0 12px;font-size:22px;color:#0D1B3E\">Set a new password</h1>\n      <p style=\"margin:0 0 22px;font-size:15px;line-height:1.55;color:#475573\">Someone asked to reset the password for this KLUTCH SportsEd account. Choose a new one with the button below.</p>\n      <a href=\"{{ .ConfirmationURL }}\" style=\"display:inline-block;background:#006CF6;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:13px 26px;border-radius:12px\">Set a new password</a>\n      <p style=\"margin:22px 0 0;font-size:13px;line-height:1.5;color:#66738F\">The link works once and expires in an hour. If you didn't ask for this, you can ignore this email; your password stays the same.</p>\n    </div>\n  </div>\n</div>",
  "mailer_otp_exp": 86400
};

async function main() {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/config/auth`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(SETTINGS),
  });
  const body = await res.json();
  if (!res.ok || body.message) throw new Error(body.message ?? `Supabase refused: ${res.status}`);
  console.log(`Emails branded. Activation links now last ${SETTINGS.mailer_otp_exp / 3600} hours.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
