import { randomBytes } from "node:crypto";
import { menu } from "@/lib/menu";

// Sample data for a guest's own throwaway restaurant. Edit freely: all times are relative to "now".
const MIN = 60_000;
const HOUR = 60 * MIN;

export const TABLE_COUNT = 12;

/** One sample order: which dishes (menu ids, qty), which table, how long ago, and its status. */
type Sample = { table: number; ago: number; status: "new" | "preparing" | "ready" | "served"; items: [string, number][]; note?: string };

const SAMPLES: Sample[] = [
  // Open now: every status, plus two that have waited too long ("late")
  { table: 1, ago: 3 * MIN, status: "new", items: [["s1", 1], ["m1", 1]] },
  { table: 2, ago: 6 * MIN, status: "new", items: [["d1", 2]], note: "Less sugar please" },
  { table: 3, ago: 14 * MIN, status: "preparing", items: [["m2", 2], ["s2", 1]] },
  { table: 4, ago: 22 * MIN, status: "preparing", items: [["m3", 1]] }, // late
  { table: 5, ago: 18 * MIN, status: "ready", items: [["s3", 1], ["e1", 2]] },
  { table: 6, ago: 27 * MIN, status: "ready", items: [["m1", 2]] }, // late
  // Served earlier today (spread over the last hours so the chart has bars)
  { table: 7, ago: 1 * HOUR + 10 * MIN, status: "served", items: [["m1", 2], ["d2", 2]] },
  { table: 8, ago: 2 * HOUR, status: "served", items: [["s1", 2], ["m2", 1], ["e2", 1]] },
  { table: 9, ago: 2 * HOUR + 40 * MIN, status: "served", items: [["m3", 2]] },
  { table: 10, ago: 3 * HOUR + 20 * MIN, status: "served", items: [["s2", 2], ["d3", 2]] },
  // Yesterday, for the "vs yesterday" comparison
  { table: 7, ago: 24 * HOUR + 30 * MIN, status: "served", items: [["m1", 1], ["s1", 1]] },
  { table: 8, ago: 25 * HOUR + 10 * MIN, status: "served", items: [["m2", 2]] },
  { table: 9, ago: 26 * HOUR, status: "served", items: [["s3", 2], ["d1", 1]] },
];

const rand = (n: number) =>
  [...randomBytes(n)].map((b) => (b % 36).toString(36)).join("").toUpperCase();

/** Rows ready for Prisma. Orders whose dish is no longer on the menu are skipped. */
export function guestSeed(now = Date.now()) {
  const dishes = new Map(menu.map((m) => [m.id, m]));
  const tables = Array.from({ length: TABLE_COUNT }, (_, i) => ({
    id: i + 1,
    token: `t-${randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x")}`,
  }));
  const orders = SAMPLES.flatMap((s) => {
    const items = s.items.flatMap(([id, qty]) => {
      const d = dishes.get(id);
      return d ? [{ menuItemId: d.id, name: d.name, qty, price: d.price, options: [] as string[] }] : [];
    });
    return items.length ? [{ id: `ORD-${rand(8)}`, table: s.table, status: s.status, note: s.note ?? null, createdAt: new Date(now - s.ago), items }] : [];
  });
  return { tables, orders };
}
