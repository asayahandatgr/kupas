import Link from "next/link";

export default function BacktestNotFound() {
  return (
    <div className="mt-6">
      <p className="kicker">404</p>
      <h1 className="mt-1 text-3xl sm:text-4xl">Hasil backtest ini tidak ditemukan.</h1>
      <p className="mt-3 max-w-prose text-ink-soft">
        Link mungkin terpotong saat disalin. Periksa lagi link-nya, atau jalankan backtest baru.
      </p>
      <Link href="/backtest" className="btn btn-primary mt-6">
        Jalankan backtest baru
      </Link>
    </div>
  );
}
