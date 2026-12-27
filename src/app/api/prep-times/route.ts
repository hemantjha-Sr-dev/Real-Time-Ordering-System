import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/supabase/server";

/**
 * Minutes each dish takes to serve, set by staff. Public: guests see it on the menu.
 * The restaurant comes from the staff session, else from the table token (?t=), else the oldest restaurant.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  const staff = await getStaff();
  const table = !staff && token ? await db.table.findUnique({ where: { token }, select: { restaurantId: true } }) : null;
  const restaurantId =
    staff?.restaurantId ?? table?.restaurantId ?? (await db.restaurant.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } }))?.id;
  const rows = restaurantId ? await db.menuItem.findMany({ where: { restaurantId }, select: { id: true, prepMinutes: true } }) : [];
  return NextResponse.json(Object.fromEntries(rows.map((r) => [r.id, r.prepMinutes])), {
    headers: { "Cache-Control": "no-store" },
  });
}
