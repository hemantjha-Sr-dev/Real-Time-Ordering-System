import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-(--d-soft) p-6 text-center text-(--d-ink)">
      <div className="w-full max-w-sm rounded-[28px] bg-white p-8 shadow-sm">
        <BrandLogo className="mx-auto mb-3 size-16" />
        <h1 className="font-heading text-2xl font-bold">Page not found</h1>
        <p className="mt-2 text-sm text-(--d-muted-text)">This link doesn&apos;t exist. Guests, please scan the QR code on your table again.</p>
        <Link
          href="/login"
          className="mt-6 flex h-12 items-center justify-center rounded-full border border-(--d-ink)/20 text-sm font-semibold hover:bg-(--d-soft)"
        >
          Staff login
        </Link>
      </div>
    </main>
  );
}
