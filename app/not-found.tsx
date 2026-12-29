import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
      <p className="kicker">404</p>
      <h1 className="mt-1 text-3xl sm:text-4xl">Halaman ini tidak ada.</h1>
      <p className="mt-3 max-w-prose text-ink-soft">Mungkin alamatnya salah ketik, atau halamannya sudah dipindah.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/saham" className="btn btn-primary">
          Buka daftar saham LQ45
        </Link>
        <Link href="/" className="btn btn-secondary">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
