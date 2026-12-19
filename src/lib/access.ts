// Who has to sign in. Since 4 Dec 2026 KLUTCH admins, and since 18 Dec 2026
// the school.
//
// OPEN_ACCESS: the school and coach views open without an account. Each device
// picks a view on the start screen; those views only show, never change, data.
// The database lets visitors who aren't signed in read the programme's data
// ("open pilot … reads" policies) and nothing else.
//
// ADMIN_SIGN_IN: the admin view needs a signed-in KLUTCH admin account (a
// profile with role admin; add one in User Management). Only signed-in admins
// can change anything: supabase/migrations/20261204120000_admin_sign_in.sql
// dropped every write policy for visitors.
//
// With OPEN_ACCESS false everyone signs in, the school and coaches too, and
// nobody gets in without an admin's approval: people ask on /request-access and
// an admin approves them in User Management. To switch that on, follow
// "Switching sign-in on" in the README: set OPEN_ACCESS to false, deploy, then
// apply supabase/switch-on/drop_open_pilot_policies.sql.
export const OPEN_ACCESS = true;
export const ADMIN_SIGN_IN = true;

// SCHOOL_SIGN_IN (since 18 Dec 2026): the school view needs the school's own
// account too (a profile with role school and the school's school_id;
// scripts/create-school-login.ts makes one), or a signed-in KLUTCH admin. The
// coach views still open without an account. The database still lets visitors
// who aren't signed in read the programme's data, because the coach views
// need it; that ends when OPEN_ACCESS goes false.
export const SCHOOL_SIGN_IN = true;

/** The start screen's memory of which view this device picked. */
export const VIEW_KEY = "klutch-view";
