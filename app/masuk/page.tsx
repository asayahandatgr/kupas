import type { Metadata } from "next";
import { LoginForm } from "@/components/account/login-form";

export const metadata: Metadata = {
  title: "Masuk atau daftar",
  description: "Masuk ke Kupas untuk menyimpan watchlist, portofolio, dan notifikasi harga.",
};

export default function MasukPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <div className="max-w-md">
        <h1 className="text-3xl sm:text-4xl">Masuk ke Kupas</h1>
        <p className="mt-3 text-ink-soft">
          Akun dipakai untuk menyimpan watchlist, portofolio, dan notifikasi harga. Grafik, backtest, dan penjelasan
          tetap bisa dibuka tanpa akun.
        </p>
        <div className="mt-8">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
