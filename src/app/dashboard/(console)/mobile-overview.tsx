"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, XAxis } from "recharts";
import { TriangleAlert } from "lucide-react";
import { FoodPhoto } from "@/components/food-photo";
import { Skeleton } from "@/components/ui/skeleton";
import { inr } from "@/lib/pricing";
import type { MenuItem } from "@/lib/menu";

export type Trend = { dir: "up" | "down" | "same"; text: string } | null;
export type LateOrder = { id: string; table: number; items: string; status: "new" | "preparing" | "ready"; mins: number };

const NUM = "tabular-nums [font-variant-numeric:lining-nums_tabular-nums]";
const CARD = "rounded-[20px] border border-(--d-border) bg-(--d-card)";
const PRESS = "transition-transform duration-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";
const STATUS = {
  new: { label: "New", dot: "bg-(--st-new-solid)", badge: "bg-(--st-new-bg) text-(--st-new-fg)" },
  preparing: { label: "Preparing", dot: "bg-(--st-prep-solid)", badge: "bg-(--st-prep-bg) text-(--st-prep-fg)" },
  ready: { label: "Ready", dot: "bg-(--st-ready-solid)", badge: "bg-(--st-ready-bg) text-(--st-ready-fg)" },
} as const;

/** The Overview on phones (below 768px). The desktop Overview is a separate block in dashboard-view. */
export function MobileOverview(p: {
  loaded: boolean;
  tablesLoaded: boolean;
  now: number;
  profile: ReactNode;
  sales: number;
  trend: Trend;
  noOrders: boolean;
  hourly: { hour: string; sales: number }[];
  counts: { new: number; preparing: number; ready: number };
  late: LateOrder[];
  lateTotal: number;
  orderCount: number;
  averageOrder: number;
  activeTables: number;
  totalTables: number;
  top: { item: MenuItem; sold: number }[];
  topTotal: number;
  itemsToday: number;
}) {
  const date = p.now ? new Date(p.now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "";
  const trendTone = p.trend?.dir === "up" ? "text-(--st-ready-fg)" : p.trend?.dir === "down" ? "text-(--st-late-fg)" : "text-(--d-muted-text)";
  const maxSold = Math.max(1, ...p.top.map((t) => t.sold));
  const last = p.hourly.length - 1;

  return (
    <div className="space-y-3 md:hidden">
      {/* 1. Title, date + Live, avatar */}
      <header className="flex items-start justify-between gap-3 pb-1">
        <div className="min-w-0">
          <h1 className="font-heading text-[28px] font-semibold leading-9">Overview</h1>
          <p className="mt-0.5 flex h-5 items-center gap-2 text-xs text-(--d-muted-text)">
            <span>{date}</span>
            <span aria-hidden>·</span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-(--st-ready-solid)" />
              Live
            </span>
          </p>
        </div>
        {p.profile}
      </header>

      {/* 2. Sales: amount and one comparison line on the left, hourly bars on the right */}
      <section aria-label="Today's sales" className={`${CARD} flex items-stretch gap-3 p-4`}>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-(--d-muted-text)">Today&apos;s sales</p>
          {p.loaded ? (
            <p className={`mt-1 truncate text-[38px] font-bold leading-[46px] tracking-tight ${NUM}`}>{inr(p.sales)}</p>
          ) : (
            <Skeleton className="mt-2 h-10 w-36" />
          )}
          {p.loaded ? (
            <p className={`mt-1 text-xs font-medium ${p.trend ? trendTone : "text-(--d-muted-text)"}`}>
              {p.trend ? p.trend.text : p.noOrders ? "No orders yet today" : "No data for yesterday"}
            </p>
          ) : (
            <Skeleton className="mt-2 h-4 w-32" />
          )}
        </div>
        <div className="h-[88px] w-[38%] min-w-[96px] shrink-0 self-end" aria-hidden>
          {p.now > 0 && p.loaded && p.hourly.length > 0 && (
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 120, height: 88 }}>
              <BarChart data={p.hourly} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <XAxis dataKey="hour" axisLine={false} tickLine={false} interval="preserveStartEnd" tick={{ fontSize: 10, fill: "var(--d-muted)" }} />
                <Bar dataKey="sales" radius={[3, 3, 0, 0]} maxBarSize={10} minPointSize={2} isAnimationActive={false}>
                  {p.hourly.map((h, i) => (
                    <Cell key={h.hour} fill={i === last ? "var(--d-accent-text)" : "var(--d-muted)"} fillOpacity={i === last ? 1 : 0.35} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 3. One card, three columns */}
      <section aria-label="Order status" className={`${CARD} grid grid-cols-3 divide-x divide-(--d-border) py-4`}>
        {(["new", "preparing", "ready"] as const).map((k) => (
          <Link key={k} href="/dashboard/live-orders" className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 px-2 ${PRESS}`}>
            <span className={`text-[28px] font-bold leading-8 text-(--d-ink) ${NUM}`}>{p.loaded ? p.counts[k] : <Skeleton className="h-7 w-7" />}</span>
            <span className="flex items-center gap-1.5 text-xs font-medium text-(--d-muted-text)">
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${STATUS[k].dot}`} />
              <span className="truncate">{STATUS[k].label}</span>
            </span>
          </Link>
        ))}
      </section>

      {/* 4. Needs attention: the longest waits first. Hidden when nothing is late. */}
      {p.loaded && p.late.length > 0 && (
        <section aria-label="Needs attention" className={`${CARD} p-4`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold leading-tight">Needs attention</h2>
            <Link href="/dashboard/live-orders" className="flex min-h-11 items-center text-sm font-semibold text-(--d-accent-text) hover:underline">
              See all{p.lateTotal > p.late.length ? ` (${p.lateTotal})` : ""}
            </Link>
          </div>
          <ul className="-mt-1 divide-y divide-(--d-border)">
            {p.late.map((o) => (
              <li key={o.id}>
                <Link href="/dashboard/live-orders" className={`flex min-h-14 items-center gap-3 py-2.5 ${PRESS}`}>
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--d-soft) text-base font-bold ${NUM}`}>{o.table}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{o.items}</span>
                    <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[o.status].badge}`}>{STATUS[o.status].label}</span>
                  </span>
                  <span className={`flex shrink-0 items-center gap-1 text-sm font-semibold text-(--st-late-fg) ${NUM}`}>
                    <TriangleAlert aria-label="Late" className="size-3.5" />
                    {o.mins} min
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 5. One strip: Orders, Avg order, Tables */}
      <section aria-label="Key figures" className={`${CARD} grid grid-cols-3 divide-x divide-(--d-border) py-3`}>
        {[
          { label: "Orders", value: String(p.orderCount), ok: p.loaded },
          { label: "Avg order", value: inr(p.averageOrder), ok: p.loaded },
          { label: "Tables", value: `${p.activeTables}/${p.totalTables}`, ok: p.tablesLoaded },
        ].map((s) => (
          <div key={s.label} className="min-w-0 px-2 text-center">
            <p className="text-xs font-medium text-(--d-muted-text)">{s.label}</p>
            {s.ok ? <p className={`mt-0.5 truncate text-lg font-bold ${NUM}`}>{s.value}</p> : <Skeleton className="mx-auto mt-1.5 h-6 w-12" />}
          </div>
        ))}
      </section>

      {/* 6. Top 5 today, same look as desktop */}
      <section aria-label="Top 5 today" className={`${CARD} p-4`}>
        <h2 className="text-lg font-semibold leading-tight">Top 5 today</h2>
        {p.loaded && p.top.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-(--d-soft) px-4 py-4 text-center text-sm text-(--d-muted-text)">No orders yet today. Your best sellers show up here.</p>
        ) : (
          <ol className="mt-3 space-y-1">
            {(p.loaded ? p.top : [null, null, null, null, null]).map((t, i) =>
              t ? (
                <li key={t.item.id} className="flex items-center gap-3 rounded-2xl p-2">
                  <div className="relative shrink-0">
                    <FoodPhoto item={t.item} className="size-12 rounded-xl" letterClass="text-lg" />
                    <span className={`absolute -left-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border-2 border-(--d-card) bg-(--d-pill) text-xs font-bold text-(--d-surface-ink) ${NUM}`}>{i + 1}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-semibold">{t.item.name}</p>
                      <span className={`shrink-0 rounded-full bg-(--d-soft) px-2.5 py-0.5 text-sm font-bold text-(--d-ink) ${NUM}`}>{t.sold}</span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-(--d-ink)/[0.06]">
                      <div className="h-full rounded-full bg-(--d-muted)/60" style={{ width: `${(t.sold / maxSold) * 100}%` }} />
                    </div>
                  </div>
                </li>
              ) : (
                <li key={i} className="flex items-center gap-3 p-2">
                  <Skeleton className="size-12 rounded-xl" />
                  <Skeleton className="h-4 w-1/2" />
                </li>
              ),
            )}
          </ol>
        )}
        {p.loaded && p.top.length > 0 && (
          <p className={`mt-2 border-t border-(--d-border) pt-3 text-xs text-(--d-muted-text) ${NUM}`}>
            {p.topTotal} of {p.itemsToday} items sold today
          </p>
        )}
      </section>
    </div>
  );
}
