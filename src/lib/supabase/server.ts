import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { isStaffEmail } from "@/lib/staff";

export type Role = "owner" | "manager" | "kitchen" | "waiter";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* called from a Server Component: the proxy refreshes the session instead */
        }
      },
    },
  });
}

/**
 * The signed-in staff member with their restaurant and role, or null. The user is verified with
 * Supabase, the restaurant and role come from the members table: never from the request.
 * Pass `roles` to allow only those roles.
 */
export async function getStaff(roles?: Role[]) {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  const user = data.user;
  if (!user || !isStaffEmail(user.email)) return null;
  let member = await db.member.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  if (!member) {
    // Demo mode: anyone who signs up joins the oldest restaurant as a manager.
    const restaurant = await db.restaurant.findFirst({ orderBy: { createdAt: "asc" } });
    if (!restaurant) return null;
    member = await db.member.upsert({
      where: { restaurantId_userId: { restaurantId: restaurant.id, userId: user.id } },
      update: {},
      create: { restaurantId: restaurant.id, userId: user.id, role: "manager" },
    });
  }
  if (!member || (roles && !roles.includes(member.role))) return null;
  return { user, restaurantId: member.restaurantId, role: member.role };
}
