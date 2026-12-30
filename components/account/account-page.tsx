"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { AlertsSection } from "./alerts-section";
import { useAuth } from "./auth-provider";
import { PortfolioSection } from "./portfolio-section";
import { useStockIndex } from "./use-stocks";
import { WatchlistSection } from "./watchlist-section";

export function AccountPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const index = useStockIndex();
  const alertTicker = params.get("alert")?.toUpperCase() ?? undefined;
  // Saat keluar atau menghapus akun, jangan dialihkan ke /masuk; tujuan sudah ditentukan.
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (ready && !user && !leaving) router.replace("/masuk");
  }, [ready, user, router, leaving]);

  if (!ready || !user) return <p role="status" className="mt-6 text-ink-soft">Memeriksa sesi login…</p>;

  async function logout() {
    setLeaving(true);
    await browserClient().auth.signOut();
    router.replace("/");
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          Masuk sebagai <span className="font-semibold text-ink">{user.email}</span>
        </p>
        <button type="button" className="btn btn-secondary" onClick={logout}>Keluar</button>
      </div>
      <nav aria-label="Bagian akun" className="mt-4 flex flex-wrap gap-x-4 text-sm">
        <a href="#watchlist" className="link inline-flex min-h-11 items-center">Watchlist</a>
        <a href="#portofolio" className="link inline-flex min-h-11 items-center">Portofolio</a>
        <a href="#notifikasi" className="link inline-flex min-h-11 items-center">Notifikasi harga</a>
      </nav>

      <section id="watchlist" aria-labelledby="h-watch" className="mt-8 scroll-mt-4">
        <h2 id="h-watch" className="text-2xl">Watchlist</h2>
        <div className="mt-3"><WatchlistSection index={index} /></div>
      </section>

      <section id="portofolio" aria-labelledby="h-porto" className="mt-12 scroll-mt-4">
        <h2 id="h-porto" className="text-2xl">Portofolio</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Catat saham yang kamu punya. Kupas tidak tersambung ke akun brokermu; semua angka kamu isi sendiri.
        </p>
        <div className="mt-4"><PortfolioSection index={index} /></div>
      </section>

      <section id="notifikasi" aria-labelledby="h-alert" className="mt-12 scroll-mt-4">
        <h2 id="h-alert" className="text-2xl">Notifikasi harga</h2>
        <div className="mt-3"><AlertsSection index={index} initialTicker={alertTicker} /></div>
      </section>

      <section aria-labelledby="h-hapus" className="mt-12 border-t-2 border-ink pt-4">
        <h2 id="h-hapus" className="text-xl">Hapus akun</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Menghapus akun beserta watchlist, portofolio, dan notifikasinya. Tidak bisa dibatalkan.
        </p>
        <button type="button" className="btn btn-secondary mt-3" onClick={deleteAccount}>
          Hapus akun saya
        </button>
      </section>
    </div>
  );

  async function deleteAccount() {
    if (!window.confirm("Hapus akun dan semua datanya? Tindakan ini tidak bisa dibatalkan.")) return;
    const { data } = await browserClient().auth.getSession();
    const res = await fetch("/api/akun/hapus", {
      method: "POST",
      headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      window.alert(body?.error?.message ?? "Akun gagal dihapus.");
      return;
    }
    setLeaving(true);
    await browserClient().auth.signOut();
    router.replace("/");
  }
}
