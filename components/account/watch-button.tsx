"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "./auth-provider";
import { friendlyDbError } from "./use-stocks";

/** Tombol simpan ke watchlist dan pintasan ke notifikasi harga di halaman detail. */
export function WatchButton({ ticker }: { ticker: string }) {
  const { user, ready } = useAuth();
  const [watching, setWatching] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    browserClient()
      .from("watchlists")
      .select("ticker")
      .eq("ticker", ticker)
      .maybeSingle()
      .then(({ data }) => alive && setWatching(!!data));
    return () => {
      alive = false;
    };
  }, [user, ticker]);

  if (!ready) return null;
  if (!user) {
    return (
      <p className="text-sm text-ink-soft">
        <Link href="/masuk" className="link text-ink">
          Masuk
        </Link>{" "}
        untuk menyimpan {ticker} ke watchlist atau memasang notifikasi harga.
      </p>
    );
  }

  async function toggle() {
    setError(null);
    const supabase = browserClient();
    const { error: err } = watching
      ? await supabase.from("watchlists").delete().eq("ticker", ticker)
      : await supabase.from("watchlists").insert({ ticker, user_id: user!.id });
    if (err) return setError(friendlyDbError(err));
    setWatching(!watching);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn btn-secondary" aria-pressed={!!watching} onClick={toggle} disabled={watching === null}>
        {watching ? `Hapus ${ticker} dari watchlist` : `Simpan ${ticker} ke watchlist`}
      </button>
      <Link href={`/akun?alert=${ticker}#notifikasi`} className="link text-sm">
        Pasang notifikasi harga
      </Link>
      {error && (
        <p role="alert" className="w-full text-sm font-semibold down">
          {error}
        </p>
      )}
    </div>
  );
}
