"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6" role="alert">
      <h1 className="text-3xl sm:text-4xl">Data gagal dimuat.</h1>
      <p className="mt-3 max-w-prose text-ink-soft">
        Kupas tidak bisa membaca database saat ini. Biasanya ini sementara. Coba muat ulang dalam beberapa detik.
      </p>
      {error.digest && <p className="mt-2 text-sm text-ink-soft">Kode kesalahan: {error.digest}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>
          Muat ulang
        </button>
        <Link href="/" className="btn btn-secondary">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
