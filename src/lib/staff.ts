/**
 * Who counts as staff: any signed-in Supabase user (open sign-up, demo mode).
 * To lock it down, set STAFF_EMAILS (comma-separated) and only those emails get in.
 */
export function isStaffEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowed = (process.env.STAFF_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.length === 0 || allowed.includes(email.toLowerCase());
}
