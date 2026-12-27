"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { advanceOrder, useOrders, useTables, type StoredOrder } from "@/lib/order-store";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Bell, Moon, Sun, ChefHat, CircleCheck, Clock, Search, Flame, LogOut, QrCode, User, LayoutDashboard, Table2, TriangleAlert, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast, Toaster } from "@/components/toast";
import { FoodPhoto } from "@/components/food-photo";
import { VegMark } from "@/components/veg-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { menuById, optionLabels } from "@/lib/menu";
import { inr, subtotalOf } from "@/lib/pricing";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useTheme } from "@/lib/use-theme";
import { SignOutDialog } from "./sign-out-dialog";
import { MenuSection } from "./menu-section";
import { TablesSection } from "./tables-section";
import { QrCentre } from "./qr-centre";
import { MobileOverview } from "./mobile-overview";

type Order = StoredOrder;
type OrderStatus = "new" | "preparing" | "ready";

const LATE_AFTER_MIN = 10;

// Minute-resolution clock so "Late" badges appear while the page is open.
// Server snapshot is 0, so no badge is rendered on the server.
const subscribeClock = (cb: () => void) => {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
};
const clockNow = () => Math.floor(Date.now() / 60_000) * 60_000;
const clockServer = () => 0;


type Section = "Overview" | "Live orders" | "Menu" | "Tables" | "QR codes";
// Each section has its own address, so a refresh (or a shared link) stays on the same section.
const nav: { name: Section; href: string; icon: LucideIcon }[] = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Live orders", href: "/dashboard/live-orders", icon: Flame },
  { name: "Menu", href: "/dashboard/menu", icon: UtensilsCrossed },
  { name: "Tables", href: "/dashboard/tables", icon: Table2 },
  { name: "QR codes", href: "/dashboard/qr", icon: QrCode },
];

const columns: { status: OrderStatus; title: string; action: string | null; dot: string; stripe: string; btn: string }[] = [
  { status: "new", title: "New", action: "Start preparing", dot: "bg-(--st-new-solid)", stripe: "bg-(--st-new-solid)", btn: "bg-(--st-new-solid) text-(--st-new-solid-fg) hover:opacity-90" },
  { status: "preparing", title: "Preparing", action: "Mark ready", dot: "bg-(--st-prep-solid)", stripe: "bg-(--st-prep-solid)", btn: "bg-(--st-prep-solid) text-(--st-prep-solid-fg) hover:opacity-90" },
  { status: "ready", title: "Ready", action: "Mark served", dot: "bg-(--st-ready-solid)", stripe: "bg-(--st-ready-solid)", btn: "bg-(--st-ready-solid) text-(--st-ready-solid-fg) hover:opacity-90" },
];

// One card style and one heading style for the whole Overview.
const CARD = "rounded-[20px] border border-(--d-border) bg-(--d-card) p-4 shadow-[0_1px_2px_rgba(27,47,42,0.04)] sm:p-5";
const HEADING = "text-lg font-semibold leading-tight sm:text-xl";
const NUM = "tabular-nums [font-variant-numeric:lining-nums_tabular-nums]";
const PRESS = "transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";

/** Comparison with yesterday. No percent when yesterday was 0 or the change is over 200%: show the difference instead. */
function trendOf(now: number, before: number, fmt: (n: number) => string = inr): { up: boolean; same?: boolean; dir: "up" | "down" | "same"; text: string } | null {
  if (before <= 0 && now <= 0) return null;
  const diff = now - before;
  const pct = before > 0 ? Math.round((diff / before) * 100) : null;
  if (diff === 0 || pct === 0) return { up: true, same: true, dir: "same", text: "Same as yesterday" };
  const dir = diff > 0 ? "up" : "down";
  const arrow = diff > 0 ? "▲" : "▼";
  if (pct === null || Math.abs(pct) > 200) return { up: diff > 0, dir, text: `${arrow} ${fmt(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than yesterday` };
  return { up: diff > 0, dir, text: `${arrow} ${Math.abs(pct)}% vs yesterday` };
}

function Stat({ label, value, trend, note, loading }: { label: string; value: string; trend?: { up: boolean; same?: boolean; text: string } | null; note?: string; loading?: boolean }) {
  return (
    <div className={`${CARD} min-w-0 !p-3 sm:!p-4`}>
      <p className="text-xs font-medium leading-4 text-(--d-muted-text)">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className={`mt-1.5 whitespace-nowrap text-xl font-bold tracking-tight sm:text-2xl ${NUM}`}>{value}</p>
      )}
      {loading ? (
        <Skeleton className="mt-2 h-3 w-full" />
      ) : (
        <p className={`mt-1 text-[11px] font-medium leading-4 ${trend ? (trend.same ? "text-(--d-muted-text)" : trend.up ? "text-(--st-ready-fg)" : "text-(--st-late-fg)") : "text-(--d-muted-text)"}`}>
          {trend?.text ?? note ?? "No data for yesterday"}
        </p>
      )}
    </div>
  );
}

/** Wait-time badge colour: green under 10 min, amber 10 to 20, red over 20. */
const waitTone = (min: number) =>
  min > 20 ? "bg-(--st-late-bg) text-(--st-late-fg)" : min >= LATE_AFTER_MIN ? "bg-(--st-prep-bg) text-(--st-prep-fg)" : "bg-(--st-ready-bg) text-(--st-ready-fg)";

function OrderCard({ order, action, stripe, btn, waited, fresh, landed, dragging, onAdvance, onDragStart, onDragEnd }: { order: Order; action: string; stripe: string; btn: string; waited: number; fresh: boolean; landed: boolean; dragging: boolean; onAdvance: () => void; onDragStart: (e: React.DragEvent) => void; onDragEnd: () => void }) {
  const mins = Math.max(0, Math.round(waited));
  const qty = order.items.reduce((s, i) => s + i.qty, 0);
  return (
    <li
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`relative cursor-grab select-none overflow-hidden rounded-[22px] border border-(--d-border) bg-(--d-card) shadow-[0_1px_2px_rgba(27,47,42,0.05)] transition-[box-shadow,opacity,transform] duration-200 hover:shadow-[0_6px_20px_rgba(27,47,42,0.08)] active:cursor-grabbing motion-reduce:transition-none ${
        dragging ? "scale-[0.97] opacity-40" : ""
      } ${landed ? "card-land [animation:card-land_260ms_ease-out]" : ""} ${
        fresh ? "[animation:order-in_300ms_ease-out,order-ring_2s_ease-out]" : ""
      }`}
    >
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${mins > 20 ? "bg-(--st-late-fg)" : stripe}`} />
      <div className="p-4 pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-(--d-pill) text-lg font-semibold text-(--d-surface-ink) tabular-nums">{order.table}</span>
            <div className="leading-tight">
              <p className="text-sm font-bold">Table {order.table}</p>
              <p className="text-xs text-(--d-muted-text)">{order.time}</p>
            </div>
          </div>
          <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${waitTone(mins)}`}>
            {mins > 20 ? <TriangleAlert className="size-3" aria-label="Late" /> : <Clock className="size-3" />}
            {mins} min
          </span>
        </div>

        <ul className="mt-4 divide-y divide-dashed divide-(--d-ink)/12">
          {order.items.map((i, n) => {
            const item = menuById.get(i.menuId);
            const portion = i.options?.includes("half") ? "Half" : i.options?.includes("full") ? "Full" : null;
            const extras = optionLabels(i.menuId, i.options).filter((l) => l !== "Half" && l !== "Full");
            return (
              <li key={`${i.menuId}-${n}`} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="mt-px flex h-6 min-w-8 items-center justify-center rounded-lg bg-(--d-soft) px-1.5 text-xs font-bold tabular-nums text-(--d-accent-text)">{i.qty}×</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-semibold">
                    {item && <VegMark veg={item.veg} />}
                    <span>{item?.name}</span>
                    {portion && <span className="rounded-full bg-(--d-soft) px-2 py-0.5 text-[11px] font-semibold text-(--d-ink)/80">{portion}</span>}
                  </p>
                  {extras.length > 0 && <p className="mt-0.5 text-xs leading-4 text-(--d-muted-text)">{extras.join(" · ")}</p>}
                </div>
              </li>
            );
          })}
        </ul>

        {order.note && (
          <p className="mt-3 rounded-xl border border-(--st-prep-fg)/30 bg-(--st-prep-bg) px-3 py-2 text-xs leading-snug text-(--st-prep-fg)">
            <span className="font-semibold">Note: </span>
            {order.note}
          </p>
        )}

        <div className="mt-4 flex items-end justify-between border-t border-dashed border-(--d-ink)/15 pt-3">
          <span className="text-xs font-medium text-(--d-muted-text)">{qty} {qty === 1 ? "item" : "items"}</span>
          <span className="text-xl font-bold leading-none tabular-nums">{inr(subtotalOf(order.items))}</span>
        </div>
        <Button
          onClick={onAdvance}
          className={`mt-3 h-11 w-full rounded-xl text-sm font-semibold transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none ${btn}`}
        >
          {action}
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </li>
  );
}

export function DashboardView() {
  const pathname = usePathname().replace(/\/$/, "");
  const section: Section = nav.find((n) => n.href === pathname)?.name ?? "Overview";
  const [lateOnly, setLateOnly] = useState(false);
  const [tableQuery, setTableQuery] = useState("");
  // Drag and drop on the board: a card can be dropped on a later column to move it forward.
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<OrderStatus | null>(null);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { dark, toggle: toggleTheme } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const [email, setEmail] = useState("");
  useEffect(() => {
    supabaseBrowser().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);
  async function signOut() {
    setSigningOut(true);
    await supabaseBrowser().auth.signOut();
    window.location.href = "/login";
  }
  const all = useOrders();
  const tables = useTables();
  const orders = (all ?? []).filter((o) => o.status !== "served");
  const now = useSyncExternalStore(subscribeClock, clockNow, clockServer);
  const waitedMin = (o: Order) => (now ? (now - o.createdAt) / 60_000 : 0);


  // Everything below is calculated from the real orders in the database: today = since midnight.
  const startOfToday = now ? new Date(now).setHours(0, 0, 0, 0) : 0;
  const todayOrders = (all ?? []).filter((o) => o.createdAt >= startOfToday);
  const orderCount = todayOrders.length;
  const sales = todayOrders.reduce((s, o) => s + subtotalOf(o.items), 0);
  const averageOrder = orderCount > 0 ? Math.round(sales / orderCount) : 0;
  const activeTables = (tables ?? []).filter((t) => t.status === "occupied").length;
  // Same stretch of yesterday (midnight until this time of day), for the "vs yesterday" lines.
  const yStart = new Date(startOfToday);
  yStart.setDate(yStart.getDate() - 1);
  const yEnd = yStart.getTime() + (now - startOfToday);
  const yOrders = now ? (all ?? []).filter((o) => o.createdAt >= yStart.getTime() && o.createdAt < yEnd) : [];
  const ySales = yOrders.reduce((s, o) => s + subtotalOf(o.items), 0);
  const yAverage = yOrders.length > 0 ? ySales / yOrders.length : 0;

  // Top 5 and hourly sales come from the very same orders as the cards above.
  const sold = new Map<string, number>();
  for (const o of todayOrders) for (const i of o.items) sold.set(i.menuId, (sold.get(i.menuId) ?? 0) + i.qty);
  const itemsToday = [...sold.values()].reduce((s, n) => s + n, 0);
  const topItems = [...sold]
    .flatMap(([menuId, n]) => {
      const item = menuById.get(menuId);
      return item ? [{ item, sold: n }] : [];
    })
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 5);
  const topTotal = topItems.reduce((s, t) => s + t.sold, 0);
  const maxSold = Math.max(1, ...topItems.map((t) => t.sold));

  const nowHour = now ? new Date(now).getHours() : 0;
  const firstHour = Math.min(10, nowHour);
  const hourly = Array.from({ length: Math.max(nowHour, firstHour + 1) - firstHour + 1 }, (_, k) => {
    const h = firstHour + k;
    const total = todayOrders
      .filter((o) => new Date(o.createdAt).getHours() === h)
      .reduce((s, o) => s + subtotalOf(o.items), 0);
    return { hour: `${h % 12 || 12}${h < 12 ? "a" : "p"}`, sales: total };
  });

  const maxHourSales = Math.max(0, ...hourly.map((h) => h.sales));
  const yTicks = maxHourSales > 0 ? [0, Math.round(maxHourSales / 2), maxHourSales] : [0];
  const moneyTick = (v: number) => (v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`);
  const urgent = orders
    .filter((o) => waitedMin(o) > LATE_AFTER_MIN)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, 5);
  const salesTrend = trendOf(sales, ySales);

  // Orders placed after this page opened slide in (the first load never animates).
  const [openedAt, setOpenedAt] = useState<number | null>(null); // set in the browser only, never during prerender
  useEffect(() => {
    const t = setTimeout(() => setOpenedAt(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);
  const order_ = ["new", "preparing", "ready"] as const;
  const dragged = dragId ? orders.find((o) => o.id === dragId) : undefined;
  const canDrop = (col: OrderStatus) => !!dragged && order_.indexOf(col) > order_.indexOf(dragged.status as OrderStatus);
  function land(id: string) {
    setLandedId(id);
    setTimeout(() => setLandedId((cur) => (cur === id ? null : cur)), 400);
  }
  function moveTo(id: string, col: OrderStatus) {
    const o = orders.find((x) => x.id === id);
    if (!o) return;
    const steps = order_.indexOf(col) - order_.indexOf(o.status as OrderStatus);
    for (let k = 0; k < steps; k++) advanceOrder(id);
    if (steps > 0) land(id);
  }
  const empty: Record<OrderStatus, { icon: LucideIcon; hint: string }> = {
    new: { icon: Flame, hint: "New orders appear here live" },
    preparing: { icon: ChefHat, hint: "Orders you start preparing show up here" },
    ready: { icon: Bell, hint: "Finished dishes wait here to be served" },
  };

  const board = (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
      {columns.map((col) => {
        const list = orders
          .filter((o) => o.status === col.status)
          .filter((o) => (!lateOnly || waitedMin(o) > LATE_AFTER_MIN) && (!tableQuery || String(o.table) === tableQuery.trim()))
          .sort((a, b) => a.createdAt - b.createdAt); // oldest first
        const Empty = empty[col.status].icon;
        return (
          <div
            key={col.status}
            onDragOver={(e) => {
              if (!canDrop(col.status)) return;
              e.preventDefault();
              setOverCol(col.status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverCol((c) => (c === col.status ? null : c));
            }}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              setOverCol(null);
              setDragId(null);
              if (id && canDrop(col.status)) moveTo(id, col.status);
            }}
            className={`flex max-h-[70vh] min-h-48 flex-col rounded-[28px] border border-(--d-border) bg-(--d-col) p-3 transition-[background-color,outline-color,opacity] duration-200 md:h-[calc(100vh-220px)] md:max-h-none md:min-h-[calc(100vh-220px)] motion-reduce:transition-none ${
              dragId && canDrop(col.status)
                ? overCol === col.status
                  ? "bg-(--d-hl) outline outline-2 outline-offset-2 outline-(--d-primary)"
                  : "outline-dashed outline-2 outline-offset-2 outline-(--d-primary)/35"
                : dragId
                  ? "opacity-60"
                  : ""
            }`}>
            <div className="flex shrink-0 items-center justify-between px-2 pb-3 pt-1">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span className={`size-2.5 rounded-full ${col.dot}`} />
                {col.title}
              </h2>
              <span className="rounded-full bg-(--d-card) px-2.5 py-0.5 text-xs font-semibold">{list.length}</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <ul className="space-y-3">
                {list.map((o) => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    action={col.action!}
                    dragging={dragId === o.id}
                    landed={landedId === o.id}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", o.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragId(o.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    stripe={col.stripe}
                    btn={col.btn}
                    waited={waitedMin(o)}
                    fresh={col.status === "new" && openedAt !== null && o.createdAt > openedAt && waitedMin(o) <= 1}
                    onAdvance={() => {
                      advanceOrder(o.id);
                      land(o.id);
                    }}
                  />
                ))}
              </ul>
              {all === null && (
                <div className="space-y-3" aria-busy="true" aria-label="Loading orders">
                  <Skeleton className="h-40 rounded-3xl bg-(--d-card)" />
                  <Skeleton className="h-32 rounded-3xl bg-(--d-card)" />
                </div>
              )}
              {all !== null && list.length === 0 && (
                <div className="flex flex-col items-center px-4 py-16 text-center text-(--d-muted-text)">
                  <Empty className="size-10" strokeWidth={1.5} />
                  <p className="mt-3 text-sm font-semibold">No orders</p>
                  <p className="mt-1 text-xs">{empty[col.status].hint}</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );

  // Tell staff when a new order arrives. The first load only sets the starting point.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (all === null) return;
    if (seen.current) {
      const fresh = all.filter((o) => !seen.current!.has(o.id));
      if (fresh.length === 1) {
        const o = fresh[0];
        toast(`New order from Table ${o.table} · ${o.items.reduce((n, i) => n + i.qty, 0)} items · ${inr(subtotalOf(o.items))}`);
      } else if (fresh.length > 1) toast(`${fresh.length} new orders arrived`);
    }
    seen.current = new Set(all.map((o) => o.id));
  }, [all]);

  const late = orders.filter((o) => waitedMin(o) > LATE_AFTER_MIN).length;

  const profileMenu = (
        <div className="relative -mr-1 shrink-0">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Profile menu"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className={`flex size-11 items-center justify-center rounded-full transition-colors duration-200 hover:bg-white/10 ${PRESS}`}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-(--d-pill) text-sm font-bold text-(--d-surface-ink)">
              {email ? email.charAt(0).toUpperCase() : <User className="size-4" aria-hidden />}
            </span>
          </button>
          {menuOpen && (
            <>
              <button aria-label="Close menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />
              <div role="menu" className="absolute right-0 top-12 z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-[20px] border border-(--d-border) bg-(--d-card) p-2 text-(--d-ink) shadow-xl">
                <p className="truncate px-3 py-2 text-sm text-(--d-muted-text)">{email || "Signed in"}</p>
                <button
                  role="menuitem"
                  onClick={() => { toggleTheme(); setMenuOpen(false); }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-(--d-soft)"
                >
                  {dark ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
                  {dark ? "Light mode" : "Dark mode"}
                </button>
                <button
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); setSignOutOpen(true); }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-(--st-late-fg) hover:bg-(--st-late-bg)"
                >
                  <LogOut className="size-[18px]" aria-hidden />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
  );

  return (
    <div className="dash-root flex min-h-screen bg-(--d-bg) text-(--d-ink)">
      <Toaster />
      <SignOutDialog open={signOutOpen} busy={signingOut} onOpenChange={setSignOutOpen} onConfirm={signOut} />
      {/* Phones: slim top bar here, section tabs in the bottom bar below. */}
      <div suppressHydrationWarning className={`fixed inset-x-0 top-0 z-30 h-[calc(3rem+env(safe-area-inset-top))] items-center justify-between bg-(--d-surface) px-4 pt-[env(safe-area-inset-top)] text-(--d-surface-ink) print:hidden ${section === "Overview" ? "hidden" : "flex md:hidden"}`}>
        <div className="flex items-center gap-2.5">
          <BrandLogo className="size-7" />
          <p className="font-heading text-lg font-semibold">Parosa</p>
        </div>
        {profileMenu}
      </div>
      <nav suppressHydrationWarning aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-(--d-border) bg-(--d-card) pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {nav.map(({ name, href, icon: Icon }) => {
          const active = section === name;
          const label = name === "Live orders" ? "Orders" : name === "QR codes" ? "QR" : name;
          return (
            <Link
              key={name}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold ${PRESS} ${active ? "text-(--d-accent-text)" : "text-(--d-muted-text)"}`}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-gradient-to-b from-(--d-surface) to-(--d-surface-2) p-4 text-(--d-surface-ink) md:flex print:hidden">
        <div className="flex items-center gap-3 px-3 pb-6 pt-3">
          <BrandLogo className="size-11" />
          <div>
            <p className="font-heading text-2xl font-semibold leading-tight">Parosa</p>
            <p className="text-xs text-(--d-surface-muted)">Staff dashboard</p>
          </div>
        </div>
        <p className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-widest text-(--d-surface-muted)">Menu</p>
        <nav className="space-y-1">
          {nav.map(({ name, href, icon: Icon }) => {
            const active = section === name;
            const count = name === "Live orders" && all !== null ? orders.length : 0;
            const spotlight = name === "QR codes" && !active; // nudges new users to try the QR flow
            return (
              <Link
                key={name}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200 motion-reduce:transition-none ${
                  active
                    ? "bg-(--d-surface-ink) text-(--d-surface) shadow-sm"
                    : "text-(--d-surface-muted) hover:bg-white/[0.07] hover:text-(--d-surface-ink)"
                }`}
              >
                {active && <span aria-hidden className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-(--d-primary)" />}
                <Icon className={`size-[18px] transition-colors ${active ? "text-(--d-accent-text)" : "text-(--d-surface-muted) group-hover:text-(--d-surface-ink)"}`} />
                <span className="flex-1">{name}</span>
                {spotlight && (
                  <span className="flex items-center gap-1.5 rounded-full bg-(--d-primary) px-2 py-0.5 text-[11px] font-semibold text-(--d-primary-fg)">
                    <span className="size-1.5 animate-pulse rounded-full bg-(--d-card) motion-reduce:animate-none" />
                    Try
                  </span>
                )}
                {count > 0 && (
                  <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums ${active ? "bg-(--d-primary) text-(--d-primary-fg)" : "bg-(--d-primary) text-(--d-primary-fg)"}`}>{count}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2">
          <div className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--d-primary) text-base font-bold uppercase text-(--d-primary-fg)">
              {email ? email[0] : "S"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{email || "Staff"}</p>
              <p className="text-xs text-(--d-surface-muted)">Signed in</p>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-(--d-surface-muted) transition-colors duration-200 hover:bg-white/[0.07] hover:text-(--d-surface-ink) motion-reduce:transition-none"
          >
            {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <button
            onClick={() => setSignOutOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-(--d-surface-muted) transition-colors duration-200 hover:bg-white/10 hover:text-(--d-surface-ink) motion-reduce:transition-none"
          >
            <LogOut className="size-[18px]" />
            Sign out
          </button>
          <p className="px-4 pt-1 text-[11px] text-(--d-surface-muted)">Powered by Parosa</p>
        </div>
      </aside>

      <main className={`min-w-0 flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:p-8 print:p-0 ${section === "Overview" ? "pt-[calc(1rem+env(safe-area-inset-top))]" : "pt-[calc(4.25rem+env(safe-area-inset-top))]"}`}>
        {section === "Overview" ? (
          <header className="mb-6 hidden items-center justify-between gap-3 md:flex">
            <div>
              <h1 className="font-heading text-2xl font-semibold leading-tight sm:text-3xl">Overview</h1>
              <p className="mt-0.5 h-5 text-sm text-(--d-muted-text)">
                {now ? new Date(now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : ""}
              </p>
            </div>
            <span className="flex items-center gap-2 rounded-full bg-(--st-ready-bg) px-3 py-1.5 text-xs font-semibold text-(--st-ready-fg)">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-(--st-ready-fg) opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-(--st-ready-fg)" />
              </span>
              Live
            </span>
          </header>
        ) : section === "QR codes" ? null : (
          <header className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
            <h1 className="font-heading text-3xl font-semibold">{section}</h1>
            {section === "Tables" && (
              <Link
                href="/dashboard/qr"
                className="flex h-11 items-center gap-2 rounded-full bg-(--d-primary) px-5 text-sm font-semibold text-(--d-primary-fg) hover:bg-(--d-primary-hover)"
              >
                <QrCode className="size-4" />
                <span className="sm:hidden">Print QR codes</span><span className="hidden sm:inline">Print table QR codes</span>
              </Link>
            )}
          </header>
        )}

        {section === "Live orders" ? (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <button
                role="switch"
                aria-checked={lateOnly}
                onClick={() => setLateOnly((v) => !v)}
                className={`flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ${
                  lateOnly ? "bg-(--d-pill) text-(--d-surface-ink)" : "bg-(--d-card) text-(--d-ink)/75 hover:bg-(--d-hover)"
                }`}
              >
                <TriangleAlert aria-hidden className="size-3.5 text-(--st-late-fg)" />
                Late only
                <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${lateOnly ? "bg-white/20" : "bg-(--d-soft)"}`}>{all === null ? "–" : late}</span>
              </button>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-(--d-muted-text)" />
                <input
                  value={tableQuery}
                  onChange={(e) => setTableQuery(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder="Table no."
                  aria-label="Filter by table number"
                  className="h-11 w-36 rounded-full sm:w-44 border border-(--d-ink)/15 bg-(--d-card) pl-10 pr-4 text-sm outline-none placeholder:text-(--d-muted-text) focus:border-(--d-primary)"
                />
              </div>
              <div className="flex items-center gap-2 text-sm font-medium text-(--d-muted-text) sm:ml-auto">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-(--st-ready-fg) opacity-60" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-(--st-ready-fg)" />
                </span>
                Live
                <span className="text-(--d-muted-text)">·</span>
                {all === null ? <Skeleton className="h-4 w-20" /> : <>{orders.length} active {orders.length === 1 ? "order" : "orders"}</>}
              </div>
            </div>
            {board}
          </>
        ) : section === "Menu" ? (
          <MenuSection />
        ) : section === "QR codes" ? (
          <QrCentre tables={tables} />
        ) : section === "Tables" ? (
          <TablesSection tables={tables} orders={all ?? []} now={now} />
        ) : (
          <>
            <MobileOverview
              loaded={all !== null}
              tablesLoaded={tables !== null}
              now={now}
              profile={profileMenu}
              sales={sales}
              trend={salesTrend}
              noOrders={orderCount === 0}
              hourly={hourly}
              counts={{ new: orders.filter((o) => o.status === "new").length, preparing: orders.filter((o) => o.status === "preparing").length, ready: orders.filter((o) => o.status === "ready").length }}
              late={orders
                .filter((o) => waitedMin(o) > LATE_AFTER_MIN)
                .sort((a, b) => a.createdAt - b.createdAt)
                .slice(0, 3)
                .map((o) => ({
                  id: o.id,
                  table: o.table,
                  status: o.status as "new" | "preparing" | "ready",
                  mins: Math.round(waitedMin(o)),
                  items: o.items.map((i) => `${i.qty}× ${menuById.get(i.menuId)?.name ?? "Item"}`).join(", "),
                }))}
              lateTotal={late}
              orderCount={orderCount}
              averageOrder={averageOrder}
              activeTables={activeTables}
              totalTables={tables?.length ?? 0}
              top={topItems}
              topTotal={topTotal}
              itemsToday={itemsToday}
            />
            <div className="hidden space-y-6 md:block">
              {/* Sales hero + three compact stats */}
              <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
                <section aria-label="Today's sales" className="flex flex-col justify-between rounded-[20px] bg-gradient-to-br from-(--d-surface) to-(--d-surface-2) p-5 text-(--d-surface-ink) shadow-[0_1px_2px_rgba(27,47,42,0.12)]">
                  <p className="text-sm font-medium text-(--d-surface-ink)/75">Today&apos;s sales</p>
                  {all === null ? (
                    <Skeleton className="mt-3 h-10 w-44 bg-white/15" />
                  ) : (
                    <p className={`mt-2 text-4xl font-bold tracking-tight sm:text-[40px] sm:leading-[48px] ${NUM}`}>{inr(sales)}</p>
                  )}
                  {all === null ? (
                    <Skeleton className="mt-3 h-6 w-32 rounded-full bg-white/15" />
                  ) : (
                    <p
                      className={`mt-3 w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                        salesTrend ? (salesTrend.same ? "bg-white/10 text-(--d-surface-muted)" : salesTrend.up ? "bg-(--st-ready-bg) text-(--st-ready-fg)" : "bg-(--st-late-bg) text-(--st-late-fg)") : "bg-white/10 text-(--d-surface-ink)"
                      }`}
                    >
                      {salesTrend?.text ?? (orderCount === 0 ? "No orders yet today" : "No data for yesterday")}
                    </p>
                  )}
                </section>
                <section aria-label="Key figures" className="grid grid-cols-3 gap-3 lg:gap-4">
                  <Stat loading={all === null} label="Orders" value={String(orderCount)} trend={trendOf(orderCount, yOrders.length, String)} />
                  <Stat loading={all === null} label="Average order" value={inr(averageOrder)} trend={trendOf(averageOrder, yAverage)} />
                  <Stat loading={tables === null} label="Active tables" value={String(activeTables)} note={`of ${tables?.length ?? 0} tables`} />
                </section>
              </div>

              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-6 lg:gap-y-6">
                {/* Order pipeline */}
                <section className={`${CARD} min-w-0 lg:col-start-2 lg:row-start-1`} aria-label="Order pipeline">
                  <h2 className={HEADING}>Order pipeline</h2>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {columns.map((col) => {
                      const n = orders.filter((o) => o.status === col.status).length;
                      return (
                        <Link
                          key={col.status}
                          href="/dashboard/live-orders"
                          className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl bg-(--d-soft)/70 px-2 py-3 hover:bg-(--d-soft) ${PRESS}`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span className={`size-2 rounded-full ${col.dot} ${n === 0 && all !== null ? "opacity-40" : ""}`} />
                            <span className={`text-2xl font-bold leading-none ${NUM} ${n === 0 && all !== null ? "text-(--d-muted-text)" : ""}`}>
                              {all === null ? <Skeleton className="h-6 w-6" /> : n}
                            </span>
                          </span>
                          <span className="text-xs font-medium text-(--d-muted-text)">{col.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>

                {/* Needs attention */}
                {all === null ? (
                  <section className={`${CARD} lg:col-start-2 lg:row-start-2`} aria-busy="true" aria-label="Loading orders">
                    <h2 className={HEADING}>Needs attention</h2>
                    <div className="mt-3 space-y-2">
                      {[0, 1].map((i) => (
                        <Skeleton key={i} className="h-10 rounded-2xl" />
                      ))}
                    </div>
                  </section>
                ) : urgent.length === 0 ? (
                  <section className={`${CARD} flex min-h-14 items-center gap-3 !py-3 lg:col-start-2 lg:row-start-2`} aria-label="Needs attention">
                    <CircleCheck className="size-5 shrink-0 text-(--st-ready-fg)" strokeWidth={1.75} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-semibold">All caught up</h2>
                      <p className="text-xs text-(--d-muted-text)">No order has waited more than {LATE_AFTER_MIN} minutes.</p>
                    </div>
                    <Link href="/dashboard/live-orders" className="flex min-h-11 shrink-0 items-center text-sm font-semibold text-(--d-accent-text) hover:underline">
                      Open live orders →
                    </Link>
                  </section>
                ) : (
                  <section className={`${CARD} border-l-4 !border-l-(--st-prep-fg) lg:col-start-2 lg:row-start-2`} aria-label="Needs attention">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className={HEADING}>Needs attention</h2>
                      <Link href="/dashboard/live-orders" className="flex min-h-11 items-center text-sm font-semibold text-(--d-accent-text) hover:underline">
                        Open live orders →
                      </Link>
                    </div>
                    <ul className="mt-1 divide-y divide-(--d-ink)/10">
                      {urgent.map((o) => (
                        <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                          <span className="rounded-full bg-(--d-pill) px-3 py-1 text-center text-sm font-semibold text-(--d-surface-ink)">Table {o.table}</span>
                          <span className={`rounded-full bg-(--st-prep-bg) px-2.5 py-0.5 text-xs font-semibold text-(--st-prep-fg) ${NUM}`}>{Math.round(waitedMin(o))} min</span>
                          <span className="ml-auto text-right text-xs font-medium capitalize text-(--d-muted-text)">{o.status}</span>
                          <p className="order-last w-full min-w-0 truncate text-sm">
                            {o.items.map((i) => `${i.qty}× ${menuById.get(i.menuId)?.name}`).join(", ")}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Sales by hour */}
                <section className={`${CARD} min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className={HEADING}>Sales today</h2>
                    {all === null ? <Skeleton className="h-4 w-24" /> : <p className={`text-sm text-(--d-muted-text) ${NUM}`}>{inr(sales)} · by hour</p>}
                  </div>
                  <div className="mt-4 h-56 lg:h-[calc(100%-2.5rem)] lg:min-h-56">
                    {/* Drawn only in the browser: the chart makes random ids, which must not be baked into the prerender. */}
                    {!now || all === null ? (
                      <Skeleton className="size-full rounded-2xl" />
                    ) : maxHourSales === 0 ? (
                      <p className="flex h-full min-h-24 items-center justify-center rounded-2xl bg-(--d-soft) px-4 text-center text-sm text-(--d-muted-text)">No sales yet today. Bars appear with the first paid order.</p>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 240 }}>
                        <LineChart data={hourly} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                          <CartesianGrid vertical={false} stroke="var(--d-grid)" />
                          <XAxis dataKey="hour" axisLine={false} tickLine={false} tickMargin={8} minTickGap={4} tick={{ fontSize: 11, fill: "var(--d-muted)" }} />
                          <YAxis axisLine={false} tickLine={false} width={44} ticks={yTicks} domain={[0, maxHourSales || 1]} tickFormatter={moneyTick} tick={{ fontSize: 11, fill: "var(--d-muted)" }} />
                          <Tooltip
                            cursor={false}
                            formatter={(v) => [inr(Number(v)), "Sales"]}
                            contentStyle={{ borderRadius: 12, border: "1px solid var(--d-border)", background: "var(--d-card)", color: "var(--d-ink)", boxShadow: "none", fontSize: 12 }}
                          />
                          <Line dataKey="sales" type="natural" stroke="var(--d-primary)" strokeWidth={2} dot={{ fill: "var(--d-primary)" }} activeDot={{ r: 6 }} isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>

                {/* Top 5 */}
                <section className={`${CARD} lg:col-span-2`}>
                  <h2 className={HEADING}>Top 5 today</h2>
                  {all === null && (
                    <div className="mt-4 space-y-4" aria-busy="true" aria-label="Loading top items">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-center gap-3">
                          <Skeleton className="size-12 rounded-xl" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-1.5 w-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {all !== null && topItems.length === 0 && (
                    <p className="mt-3 rounded-2xl bg-(--d-soft) px-4 py-4 text-center text-sm text-(--d-muted-text)">No orders yet today. Your best sellers show up here.</p>
                  )}
                  <ol className="mt-3 space-y-1 lg:grid lg:grid-cols-2 lg:gap-x-6 lg:gap-y-1 lg:space-y-0">
                    {topItems.map(({ item, sold }, idx) => {
                      const first = idx === 0;
                      return (
                        <li
                          key={item.id}
                          className={`flex items-center gap-3 rounded-2xl p-2.5 transition-colors duration-200 motion-reduce:transition-none ${
                            first ? "bg-gradient-to-r from-(--d-primary)/12 to-(--d-soft)/60 lg:col-span-2 lg:p-3.5" : "hover:bg-(--d-soft)/60"
                          }`}
                        >
                          <div className="relative shrink-0">
                            <FoodPhoto item={item} className={`rounded-xl ${first ? "size-16" : "size-12"}`} letterClass="text-lg" />
                            <span
                              className={`absolute -left-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border-2 border-white text-xs font-bold ${NUM} ${
                                first ? "bg-(--d-primary) text-(--d-primary-fg)" : "bg-(--d-pill) text-(--d-surface-ink)"
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-3">
                              <p className={`truncate font-semibold ${first ? "text-base" : "text-sm"}`}>{item.name}</p>
                              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${NUM} ${first ? "bg-(--d-primary) text-(--d-primary-fg)" : "bg-(--d-soft) text-(--d-ink)"}`}>{sold}</span>
                            </div>
                            <div className={`mt-2 rounded-full bg-(--d-ink)/[0.06] ${first ? "h-2" : "h-1.5"}`}>
                              <div
                                className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-200 motion-reduce:transition-none ${first ? "from-(--d-accent-text) to-(--d-primary)" : "from-(--d-primary)/35 to-(--d-primary)/70"}`}
                                style={{ width: `${(sold / maxSold) * 100}%` }}
                              />
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {all !== null && (
                    <p className={`mt-2 border-t border-(--d-ink)/10 pt-3 text-xs text-(--d-muted-text) ${NUM}`}>
                      {topTotal} of {itemsToday} items sold today
                    </p>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
