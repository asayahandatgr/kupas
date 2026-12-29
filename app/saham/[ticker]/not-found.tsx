import Link from "next/link";

export default function StockNotFound() {
  return (
    <div className="mt-6">
      <p className="kicker">404</p>
      <h1 className="mt-1 text-3xl sm:text-4xl">Kode saham ini tidak ada di Kupas.</h1>
      <p className="mt-3 max-w-prose text-ink-soft">
        Kupas hanya memuat saham LQ45. Kode saham terdiri dari 4 huruf, misalnya BBCA atau TLKM.
      </p>
      <Link href="/saham" className="btn btn-primary mt-6">
        Kembali ke daftar saham
      </Link>
    </div>
  );
}
