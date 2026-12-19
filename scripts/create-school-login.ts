// Makes the school's sign-in for the school view (src/lib/access.ts,
// SCHOOL_SIGN_IN): an account with a password and a profile with role school
// for the programme's school. No email is sent; the address is only the login
// ID, so it needn't be a real mailbox (but "Forgot password?" then reaches
// nobody: run this again with --reset for a new password).
//
//   set -a && source .env.local && set +a && npx tsx scripts/create-school-login.ts <email>
//   set -a && source .env.local && set +a && npx tsx scripts/create-school-login.ts <email> --reset
//
// It prints the password once. Pass it to the school directly; it isn't stored
// anywhere else.

import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { PROGRAMME } from "../src/lib/programme";

const [, , email, flag] = process.argv;
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Usage: npx tsx scripts/create-school-login.ts <email> [--reset]");
  process.exit(1);
}

const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

/** Four groups of four, without look-alike characters (0/O, 1/l/I): about 90 bits. */
function password() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => chars[randomInt(chars.length)]).join("")).join("-");
}

async function main() {
  const { data: school, error: schoolError } = await db.from("schools").select("id, name").eq("name", PROGRAMME.schoolName).single();
  if (schoolError || !school) throw new Error(`Couldn't find the school "${PROGRAMME.schoolName}".`);

  const { data: list, error: listError } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw listError;
  const existing = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (existing && flag !== "--reset") throw new Error(`${email} already has an account. Add --reset for a new password.`);

  const secret = password();
  let userId: string;
  if (existing) {
    const { error } = await db.auth.admin.updateUserById(existing.id, { password: secret, email_confirm: true });
    if (error) throw error;
    userId = existing.id;
  } else {
    const { data, error } = await db.auth.admin.createUser({ email, password: secret, email_confirm: true, user_metadata: { full_name: PROGRAMME.displayName } });
    if (error) throw error;
    userId = data.user.id;
  }

  const { error: profileError } = await db
    .from("profiles")
    .upsert({ id: userId, role: "school", school_id: school.id, coach_id: null, full_name: PROGRAMME.displayName });
  if (profileError) {
    if (!existing) await db.auth.admin.deleteUser(userId);
    throw profileError;
  }

  console.log(`${existing ? "New password for" : "Made"} the school's sign-in: ${email} (${school.name})`);
  console.log(`Password: ${secret}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
