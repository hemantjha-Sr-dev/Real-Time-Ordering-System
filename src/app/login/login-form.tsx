"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleAlert, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { GuestLoginButton } from "./guest-login-button";

export function LoginForm({ mode = "login" }: { mode?: "login" | "signup" }) {
  const signup = mode === "signup";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const sb = supabaseBrowser();
    if (signup) {
      const { data, error: signUpError } = await sb.auth.signUp({ email, password });
      if (signUpError) {
        setError(signUpError.message);
        setBusy(false);
        return;
      }
      // With "Confirm email" switched on in Supabase there is no session yet.
      if (!data.session) {
        setError("Check your email to confirm your account, then sign in.");
        setBusy(false);
        return;
      }
    } else {
      const { error: authError } = await sb.auth.signInWithPassword({ email, password });
      if (authError) {
        setError("Wrong email or password.");
        setBusy(false);
        return;
      }
    }
    // Signed in is not enough: the account must also be on the staff list.
    const me = await fetch("/api/me", { cache: "no-store" });
    if (!me.ok) {
      await sb.auth.signOut();
      setError("This account is not allowed to use the dashboard.");
      setBusy(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  const field =
    "login-field h-12 w-full rounded-xl border border-(--d-border) bg-white pl-12 pr-4 text-[15px] text-(--d-ink) outline-none placeholder:text-(--d-muted-text) focus:border-transparent focus:ring-2 focus:ring-(--d-primary)";
  const icon = "pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-(--d-muted-text)";
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-sm font-semibold">
        Email
        <span className="relative mt-1.5 block">
          <Mail aria-hidden className={icon} />
          <input type="email" required autoComplete="email" placeholder="you@restaurant.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </span>
      </label>
      <label className="block text-sm font-semibold">
        Password
        <span className="relative mt-1.5 block">
          <Lock aria-hidden className={icon} />
          <input
            type={show ? "text" : "password"}
            required
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 6 : undefined}
            placeholder={signup ? "At least 6 characters" : "Your password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${field} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-(--d-muted-text) hover:bg-(--d-soft)"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </span>
      </label>
      <Button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-xl bg-(--d-primary) text-base font-semibold text-(--d-primary-fg) hover:bg-(--d-primary-hover) disabled:opacity-70"
      >
        {busy ? (
          <>
            <Loader2 className="size-5 animate-spin motion-reduce:animate-none" />
            {signup ? "Creating account…" : "Signing in…"}
          </>
        ) : (
          signup ? "Create account" : "Sign in"
        )}
      </Button>
      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm font-medium text-(--st-late-fg)">
          <CircleAlert className="size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex items-center gap-3 py-1 text-xs text-(--d-muted-text)" aria-hidden>
        <span className="h-px flex-1 bg-(--d-border)" />
        or
        <span className="h-px flex-1 bg-(--d-border)" />
      </div>
      <GuestLoginButton />
      <p className="pt-2 text-center text-sm text-(--d-muted-text)">
        {signup ? "Already have an account?" : "No account yet?"}{" "}
        <Link href={signup ? "/login" : "/signup"} className="font-semibold text-(--d-accent-text) hover:underline">
          {signup ? "Sign in" : "Create one"}
        </Link>
      </p>
    </form>
  );
}
