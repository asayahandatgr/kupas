import Link from "next/link";

export default function StockNotFound() {
  return (
    <div className="mt-6">
      <p className="kicker">404</p>
      <h1 className="mt-1 text-3xl sm:text-4xl">Kode saham ini tidak ada di Kupas.</h1>
      <p className="mt-3 max-w-prose text-ink-soft">
        Kupas memuat saham yang tercatat di Bursa Efek Indonesia. Kode saham terdiri dari 4 huruf, misalnya BBCA atau
        TLKM. Saham yang baru tercatat atau sedang disuspensi kadang belum punya data.
      </p>
      <Link href="/saham" className="btn btn-primary mt-6">
        Kembali ke daftar saham
      </Link>
    </div>
  );
}
