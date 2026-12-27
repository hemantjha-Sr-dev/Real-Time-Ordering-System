import { Check } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm } from "./login-form";
import { StaffNotice } from "./staff-notice";

const points = ["Live orders", "QR table menus", "Bills in one tap"];

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  return (
    <main className="flex min-h-screen bg-(--d-soft) text-(--d-ink)">
      {!signup && <StaffNotice />}
      {/* Chrome's autofill paints fields yellow/blue; keep them white with our text colour. */}
      <style>{`
        .login-field:-webkit-autofill,
        .login-field:-webkit-autofill:hover,
        .login-field:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px #fff inset;
          -webkit-text-fill-color: #1F2E2A;
          caret-color: #1F2E2A;
          transition: background-color 9999s ease-out 0s;
        }
      `}</style>

      {/* Left: brand panel (desktop only) */}
      <section className="relative hidden w-[55%] flex-col justify-between overflow-hidden bg-(--d-surface) p-12 text-(--d-surface-ink) lg:flex">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(181,80,42,0.08),transparent_60%)]" />
        <div className="relative flex items-center gap-3">
          <BrandLogo className="size-10" />
          <span className="font-heading text-2xl font-semibold">Parosa</span>
        </div>
        <div className="relative max-w-xl">
          <h2 className="text-[44px] font-semibold leading-[1.1]">Every table, kitchen and bill. One screen.</h2>
          <p className="mt-5 text-base text-(--d-surface-muted)">Live orders, table QR codes and sales, built for restaurants and cafes.</p>
        </div>
        <ul className="relative flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium text-(--d-surface-ink)/85">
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

      {/* Right: form */}
      <section className="flex w-full flex-col items-center justify-center px-6 py-10 lg:w-[45%]">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <BrandLogo className="size-9" />
            <span className="font-heading text-xl font-semibold">Parosa</span>
          </div>
          <h1 className="font-heading text-[32px] font-semibold leading-tight">{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-1.5 text-sm text-(--d-muted-text)">{signup ? "Sign up to try the staff dashboard" : "Sign in to your staff dashboard"}</p>
          <LoginForm mode={mode} />
          <p className="mt-10 text-center text-xs text-(--d-muted-text)">Powered by Parosa</p>
        </div>
      </section>
    </main>
  );
}
