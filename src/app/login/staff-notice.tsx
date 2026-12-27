"use client";

import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Activity, QrCode, Smartphone, User, X, type LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { GuestLoginButton } from "./guest-login-button";

const STEPS: [string, string, LucideIcon][] = [
  ["Continue as guest", "or log in.", User],
  ["Open QR codes", "and pick a table.", QrCode],
  ["Scan it", "with another phone and order.", Smartphone],
  ["Watch live", "in Live orders.", Activity],
];

/** Shown as soon as the app opens: this is the staff panel, guests order through the table QR. */
export function StaffNotice() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[#1B2623]/60 backdrop-blur-sm transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          // The modal is drawn outside the page, so it carries the login palette itself.
          style={
            {
              "--d-soft": "#F6F3EC",
              "--d-hover": "#EFECE4",
              "--d-border": "#DDD6C8",
              "--d-ink": "#181D1B",
              "--d-muted-text": "#5C6460",
              "--d-primary": "#B35334",
              "--d-primary-hover": "#9A452A",
              "--d-primary-fg": "#FFFFFF",
            } as React.CSSProperties
          }
          className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[min(92vw,448px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-(--d-border) bg-(--d-soft) p-6 text-(--d-ink) shadow-[0_24px_60px_-12px_rgba(27,38,35,0.35)] transition-all duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none sm:p-8"
        >
          <Dialog.Close aria-label="Close" className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-(--d-muted-text) transition-colors hover:bg-(--d-hover) hover:text-(--d-ink) focus-visible:outline-2 focus-visible:outline-(--d-primary)">
            <X className="size-5" />
          </Dialog.Close>
          <div className="text-center">
            <BrandLogo className="mx-auto size-14 rounded-full ring-1 ring-(--d-border) ring-offset-4 ring-offset-(--d-soft)" />
            <Dialog.Title className="mt-5 text-2xl font-bold">Try the demo</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-(--d-muted-text)">Restaurant admin panel. Try it in 4 steps.</Dialog.Description>
          </div>
          <ol className="mt-6">
            {STEPS.map(([title, text, Icon], n) => (
              <li key={title} className="relative flex items-center gap-3 pb-5 last:pb-0">
                {n < STEPS.length - 1 && <span aria-hidden className="absolute left-3 top-8 bottom-1 w-px bg-(--d-border)" />}
                <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-(--d-primary) text-xs font-bold text-(--d-primary-fg)">{n + 1}</span>
                <span className="flex-1 text-sm"><b className="font-semibold">{title}</b> <span className="text-(--d-muted-text)">{text}</span></span>
                <Icon aria-hidden className="size-4 shrink-0 text-(--d-muted-text)" />
              </li>
            ))}
          </ol>
          <Dialog.Close className="mt-6 h-12 w-full rounded-xl bg-(--d-primary) text-sm font-semibold text-(--d-primary-fg) transition-all duration-200 hover:bg-(--d-primary-hover) active:scale-[0.98] motion-reduce:transition-none">
            Continue to login
          </Dialog.Close>
          <div className="mt-3">
            <GuestLoginButton />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
