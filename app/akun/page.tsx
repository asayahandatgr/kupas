import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountPage } from "@/components/account/account-page";

export const metadata: Metadata = {
  title: "Akun",
  robots: { index: false },
};

export default function AkunPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-3xl sm:text-4xl">Akun</h1>
      <Suspense fallback={<p role="status" className="mt-6 text-ink-soft">Memuat akun…</p>}>
        <AccountPage />
      </Suspense>
    </div>
  );
}
