// TEMPORARY: sign-in is off for the pilot. Anyone with the app's address picks
// a view (admin, a coach, or the school) and can use it; the database allows
// this through the "open pilot" policies.
//
// With sign-in on, nobody gets in without an admin's approval: people ask on
// /request-access, an admin approves them in User Management, and approval
// emails an activation link. To switch it on, follow "Switching sign-in on" in
// the README: set this to false, deploy, then apply
// supabase/switch-on/drop_open_pilot_policies.sql.
export const OPEN_ACCESS = true;
