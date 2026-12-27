import { Check } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm } from "./login-form";
import { StaffNotice } from "./staff-notice";

const points = ["Live orders", "QR table menus", "Bills in one tap"];

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  return (
    <main
      className="flex min-h-screen bg-(--d-soft) text-(--d-ink)"
      style={
        {
          // This page's own palette: forest slate, linen, terracotta.
          "--d-soft": "#F6F3EC",
          "--d-hover": "#EFECE4",
          "--d-border": "#DDD6C8",
          "--d-ink": "#181D1B",
          "--d-muted-text": "#5C6460",
          "--d-surface": "#1B2623",
          "--d-surface-ink": "#F8F6F1",
          "--d-primary": "#B35334",
          "--d-primary-hover": "#9A452A",
          "--d-primary-fg": "#FFFFFF",
          "--d-accent-text": "#9A452A",
        } as React.CSSProperties
      }
    >
      {!signup && <StaffNotice />}
      {/* Chrome's autofill paints fields yellow/blue; keep them white with our text colour. */}
      <style>{`
        .login-field:-webkit-autofill,
        .login-field:-webkit-autofill:hover,
        .login-field:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px #fff inset;
          -webkit-text-fill-color: #181D1B;
          caret-color: #181D1B;
          transition: background-color 9999s ease-out 0s;
        }
      `}</style>

      {/* Left: brand panel (desktop only) */}
      <section className="relative hidden w-[55%] flex-col justify-between overflow-hidden bg-(--d-surface) px-14 py-12 text-(--d-surface-ink) lg:flex">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60%_50%_at_80%_20%,rgba(179,83,52,0.16),transparent_70%),radial-gradient(50%_45%_at_10%_90%,rgba(111,160,140,0.10),transparent_70%)]"
        />
        <div className="relative flex items-center gap-3">
          <BrandLogo className="size-10" />
          <span className="font-heading text-2xl font-semibold">Parosa</span>
        </div>

        <div className="relative max-w-xl">
          <h2 className="text-[46px] font-semibold leading-[1.08] tracking-tight">Every table, kitchen and bill. One screen.</h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-(--d-surface-muted)">Live orders, table QR codes and sales, built for restaurants and cafes.</p>

          {/* Decorative live preview */}
          <div aria-hidden className="mt-10 max-w-sm space-y-3">
            {[
              { table: "Table 4", items: "2 items", state: "Preparing", dot: "bg-[#E5B34D]", time: "08:42" },
              { table: "Table 7", items: "3 items", state: "Ready", dot: "bg-[#6CCB95]", time: "02:15" },
            ].map((o) => (
              <div key={o.table} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 backdrop-blur-sm">
                <span className={`size-2 shrink-0 rounded-full ${o.dot}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{o.table}</p>
                  <p className="text-xs text-(--d-surface-muted)">{o.items} · {o.state}</p>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums">{o.time}</span>
              </div>
            ))}
          </div>
        </div>

        <ul className="relative flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-sm font-medium text-(--d-surface-ink)/90">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <span className="flex size-5 items-center justify-center rounded-full bg-(--d-primary)">
                <Check className="size-3 text-white" strokeWidth={3} />
              </span>
              {p}
            </li>
          ))}
        </ul>
      </section>

      {/* Right: auth card */}
      <section className="flex w-full flex-col items-center justify-center px-4 py-10 sm:px-6 lg:w-[45%]">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandLogo className="size-9" />
            <span className="font-heading text-xl font-semibold">Parosa</span>
          </div>
          <div className="rounded-3xl border border-(--d-border) bg-(--d-hover) p-6 shadow-[0_1px_2px_rgba(24,29,27,0.05)] sm:p-8">
            <h1 className="font-heading text-[30px] font-semibold leading-tight">{signup ? "Create your account" : "Welcome back"}</h1>
            <p className="mt-1.5 text-sm text-(--d-muted-text)">{signup ? "Sign up to try the staff dashboard" : "Sign in to your staff dashboard"}</p>
            <LoginForm mode={mode} />
          </div>
          <p className="mt-6 text-center text-xs text-(--d-muted-text)">Powered by Parosa</p>
        </div>
      </section>
    </main>
  );
}
