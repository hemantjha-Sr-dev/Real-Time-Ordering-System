"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { menu } from "@/lib/menu";
import { supabaseServer } from "@/lib/supabase/server";
import { guestSeed } from "./guest-seed";

export type GuestLoginResult = { ok: true } | { ok: false; error: string };

// Small in-memory limiter: about 10 guests per IP per hour. It is per server instance, so on
// serverless hosting it is only a speed bump; a shared store would make it strict.
const LIMIT = 10;
const WINDOW_MS = 60 * 60_000;
const seen = new Map<string, number[]>();

function allow(ip: string) {
  const now = Date.now();
  const recent = (seen.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    seen.set(ip, recent);
    return false;
  }
  seen.set(ip, [...recent, now]);
  if (seen.size > 5000) for (const [k, v] of seen) if (v.every((t) => now - t >= WINDOW_MS)) seen.delete(k);
  return true;
}

/**
 * Creates a throwaway account with its own demo restaurant, then signs in through the normal
 * email + password flow. The email ends with @guest.<this site's host> so old ones can be cleaned up.
 */
export async function guestLoginAction(): Promise<GuestLoginResult> {
  const h = await headers();
  const ip = h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  if (!allow(ip)) return { ok: false, error: "Too many demo accounts from this network. Please try again in an hour." };

  try {
    const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "parosa.app").split(":")[0];
    // "localhost" or an IP is not a valid email domain, so use a fixed one there.
    const domain = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) && !/^\d+(\.\d+){3}$/.test(host) ? host : "parosa.app";
    const email = `guest-${randomBytes(6).toString("hex")}@guest.${domain}`;
    const password = randomBytes(27).toString("base64url"); // 36 characters

    const sb = await supabaseServer();
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error || !data.user) {
      console.error("Guest signUp failed:", error?.message);
      return { ok: false, error: "Could not set up the demo. Please try again." };
    }
    // With "Confirm email" switched on in Supabase a guest cannot sign in right away.
    if (!data.session) return { ok: false, error: "Demo accounts need email confirmation turned off in Supabase." };

    // Everything the guest sees is created in one transaction: all of it, or none of it.
    const { tables, orders } = guestSeed();
    const openTables = new Set(orders.filter((o) => o.status !== "served").map((o) => o.table));
    await db.$transaction(async (tx) => {
      const restaurant = await tx.restaurant.create({
        data: { name: "Parosa Demo", slug: `demo-${randomBytes(5).toString("hex")}` },
      });
      const restaurantId = restaurant.id;
      await tx.member.create({ data: { restaurantId, userId: data.user!.id, role: "owner" } });
      await tx.menuItem.createMany({
        data: menu.map((m, i) => ({
          restaurantId,
          id: m.id,
          category: m.category,
          name: m.name,
          description: m.description,
          price: m.price,
          veg: m.veg,
          image: m.image,
          prepMinutes: m.prepMinutes,
          spice: m.spice,
          isPopular: !!m.isPopular,
          sortOrder: i,
        })),
      });
      await tx.table.createMany({
        data: tables.map((t) => ({
          restaurantId,
          ...t,
          ...(openTables.has(t.id) ? { status: "occupied" as const, occupiedSince: new Date(Date.now() - 30 * 60_000) } : {}),
        })),
      });
      // Two bulk inserts instead of one per order: the database is a few hundred ms away.
      await tx.order.createMany({
        data: orders.map((o) => ({ id: o.id, restaurantId, table: o.table, status: o.status, note: o.note, createdAt: o.createdAt })),
      });
      await tx.orderItem.createMany({
        data: orders.flatMap((o) => o.items.map((i) => ({ ...i, restaurantId, orderId: o.id }))),
      });
    }, { timeout: 20_000, maxWait: 10_000 });

    // The same credentials sign-in a normal user goes through.
    const { error: signInError } = await sb.auth.signInWithPassword({ email, password });
    if (signInError) return { ok: false, error: "Could not sign in to the demo. Please try again." };
    return { ok: true };
  } catch (e) {
    console.error("Guest login failed:", e);
    return { ok: false, error: "Could not set up the demo. Please try again." };
  }
}
