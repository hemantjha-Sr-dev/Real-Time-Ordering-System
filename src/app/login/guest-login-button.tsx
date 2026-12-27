"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast, Toaster } from "@/components/toast";
import { guestLoginAction } from "./guest-actions";

/** "Continue as guest": a throwaway demo account with sample data, no sign-up needed. */
export function GuestLoginButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      const res = await guestLoginAction();
      if (res.ok) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
      toast(res.error, { tone: "error" });
    } catch {
      toast("Could not set up the demo. Please try again.", { tone: "error" });
    }
    setBusy(false);
  }

  return (
    <>
      <Toaster />
      <Button
        type="button"
        variant="outline"
        onClick={go}
        disabled={busy}
        className="h-[52px] w-full rounded-[14px] border-(--d-ink)/20 bg-transparent text-base font-semibold text-(--d-ink) hover:bg-(--d-soft) disabled:opacity-70"
      >
        {busy ? (
          <>
            <Loader2 className="size-5 animate-spin motion-reduce:animate-none" />
            Setting up your demo…
          </>
        ) : (
          <>
            <User className="size-5" aria-hidden />
            Continue as guest
          </>
        )}
      </Button>
    </>
  );
}
