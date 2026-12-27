"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, TriangleAlert, UtensilsCrossed } from "lucide-react";
import { FoodPhoto } from "@/components/food-photo";
import { Skeleton } from "@/components/ui/skeleton";
import { inr } from "@/lib/pricing";
import type { MenuItem } from "@/lib/menu";

export type Trend = { dir: "up" | "down" | "same"; text: string } | null;

const NUM = "tabular-nums [font-variant-numeric:lining-nums_tabular-nums]";
const PRESS = "transition-transform duration-200 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";
const CARD20 = "rounded-[20px] border border-(--d-border) bg-(--d-card)";

/** Counts up to `target` over 600ms; jumps straight there when the user prefers reduced motion. */
function useCountUp(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      const id = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(id);
    }
    const t0 = performance.now();
    let id = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 600);
      const v = Math.round(start + (target - start) * (1 - Math.pow(1 - p, 3)));
      from.current = v;
      setShown(v);
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target]);
  return shown;
}

// Full class names, so Tailwind can see them.
const TILES = [
  { key: "new", title: "New", solid: "bg-(--st-new-solid) text-(--st-new-solid-fg)", soft: "bg-(--st-new-bg) text-(--st-new-fg)" },
  { key: "preparing", title: "Preparing", solid: "bg-(--st-prep-solid) text-(--st-prep-solid-fg)", soft: "bg-(--st-prep-bg) text-(--st-prep-fg)" },
  { key: "ready", title: "Ready", solid: "bg-(--st-ready-solid) text-(--st-ready-solid-fg)", soft: "bg-(--st-ready-bg) text-(--st-ready-fg)" },
] as const;

export function MobileOverview(p: {
  loaded: boolean;
  tablesLoaded: boolean;
  now: number;
  name: string;
  sales: number;
  trend: Trend;
  noOrders: boolean;
  counts: { new: number; preparing: number; ready: number };
  late: number;
  orderCount: number;
  averageOrder: number;
  activeTables: number;
  totalTables: number;
  top: { item: MenuItem; sold: number }[];
}) {
  const sales = useCountUp(p.sales);
  const hour = p.now ? new Date(p.now).getHours() : -1;
  const hello = hour < 0 ? "Hello" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const date = p.now ? new Date(p.now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "";
  const trendTone =
    p.trend?.dir === "up" ? "text-[#9CF0C4]" : p.trend?.dir === "down" ? "text-[#FFB4AE]" : "text-(--d-surface-muted)";
  const trendIcon = p.trend?.dir === "up" ? "▲ " : p.trend?.dir === "down" ? "▼ " : "";

  return (
    <div className="space-y-4 md:hidden">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold leading-tight">
            {hello}
            {p.name ? `, ${p.name}` : ""}
          </h1>
          <p className="mt-0.5 h-5 text-sm text-(--d-muted-text)">{date}</p>
        </div>
        <span className="flex shrink-0 items-center gap-2 rounded-full bg-(--st-ready-bg) px-3 py-1.5 text-xs font-semibold text-(--st-ready-fg)">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-(--st-ready-fg) opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-(--st-ready-fg)" />
          </span>
          Live
        </span>
      </header>

      {/* Hero */}
      <section aria-label="Today's sales" className="rounded-[28px] bg-[image:var(--d-hero)] p-5 text-(--d-surface-ink)">
        <p className="text-sm font-medium text-(--d-surface-muted)">Today&apos;s sales</p>
        {p.loaded ? (
          <p className={`mt-1 text-[38px] font-bold leading-[46px] tracking-tight ${NUM}`}>{inr(sales)}</p>
        ) : (
          <Skeleton className="mt-3 h-10 w-44 bg-white/15" />
        )}
        {p.loaded ? (
          <p className={`mt-1 text-sm font-semibold ${p.trend ? trendTone : "text-(--d-surface-muted)"}`}>
            {p.trend ? `${trendIcon}${p.trend.text}` : p.noOrders ? "No orders yet today" : "No data for yesterday"}
          </p>
        ) : (
          <Skeleton className="mt-3 h-5 w-40 bg-white/15" />
        )}
        <Link
          href="/dashboard/live-orders"
          className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--d-primary) text-sm font-semibold text-(--d-primary-fg) hover:bg-(--d-primary-hover) ${PRESS}`}
        >
          Open live orders
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      {/* Status tiles: solid when there is something to do, soft when empty */}
      <section aria-label="Order status" className="grid grid-cols-3 gap-2.5">
        {TILES.map(({ key, title, solid: solidCls, soft }) => {
          const n = p.counts[key];
          const solid = p.loaded && n > 0;
          return (
            <Link
              key={`${key}-${n}`}
              href="/dashboard/live-orders"
              className={`flex min-h-[84px] min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] px-2 py-3 ${PRESS} ${
                solid ? solidCls : soft
              } ${solid ? "motion-safe:animate-[soft-pulse_1.2s_ease-out_1]" : ""}`}
            >
              <span className={`text-3xl font-bold leading-none ${NUM}`}>{p.loaded ? n : <Skeleton className="h-7 w-7" />}</span>
              <span className="truncate text-xs font-semibold">{title}</span>
            </Link>
          );
        })}
        {p.loaded && p.late > 0 && (
          <Link
            href="/dashboard/live-orders"
            className={`col-span-3 flex min-h-11 items-center justify-center gap-2 rounded-full bg-(--st-late-solid) px-4 text-sm font-semibold text-(--st-late-solid-fg) ${PRESS}`}
          >
            <TriangleAlert aria-hidden className="size-4" />
            {p.late} late {p.late === 1 ? "order" : "orders"}
          </Link>
        )}
      </section>

      {/* One strip: Orders, Avg order, Tables */}
      <section aria-label="Key figures" className={`${CARD20} grid grid-cols-3 divide-x divide-(--d-border) py-3`}>
        {[
          { label: "Orders", value: String(p.orderCount), ok: p.loaded },
          { label: "Avg order", value: inr(p.averageOrder), ok: p.loaded },
          { label: "Tables", value: `${p.activeTables}/${p.totalTables}`, ok: p.tablesLoaded },
        ].map((s) => (
          <div key={s.label} className="min-w-0 px-3 text-center">
            <p className="text-xs font-medium text-(--d-muted-text)">{s.label}</p>
            {s.ok ? (
              <p className={`mt-0.5 truncate text-lg font-bold ${NUM}`}>{s.value}</p>
            ) : (
              <Skeleton className="mx-auto mt-1.5 h-6 w-12" />
            )}
          </div>
        ))}
      </section>

      {/* Popular today */}
      <section aria-label="Popular today" className={`${CARD20} p-4`}>
        <h2 className="text-lg font-semibold leading-tight">Popular today</h2>
        {p.loaded && p.top.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-(--d-soft) px-4 py-4 text-center text-sm text-(--d-muted-text)">No orders yet today. Best sellers show up here.</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {(p.loaded ? p.top : [null, null, null]).map((t, i) =>
              t ? (
                <li key={t.item.id} className="flex min-h-14 items-center gap-3">
                  <FoodPhoto item={t.item} className="size-14 rounded-2xl" icon={<UtensilsCrossed className="size-5 text-(--d-muted-text)" aria-hidden />} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.item.name}</p>
                    <p className="text-xs text-(--d-muted-text)">{t.item.category}</p>
                  </div>
                  <span className={`rounded-full bg-(--d-primary-soft) px-3 py-1 text-xs font-bold text-(--d-ink) ${NUM}`}>{t.sold} sold</span>
                </li>
              ) : (
                <li key={i} className="flex items-center gap-3">
                  <Skeleton className="size-14 rounded-2xl" />
                  <Skeleton className="h-4 w-1/2" />
                </li>
              ),
            )}
          </ol>
        )}
      </section>
    </div>
  );
}
