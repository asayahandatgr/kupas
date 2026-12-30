"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Change } from "@/components/stock/change";
import { formatNumber, formatRupiah } from "@/lib/format";
import { browserClient } from "@/lib/supabase/browser";
import { fetchSnapshots, type Snap, type StockInfo } from "./use-stocks";

export function WatchlistSection({ index }: { index: Map<string, StockInfo> | null }) {
  const [tickers, setTickers] = useState<string[] | null>(null);
  const [snaps, setSnaps] = useState<Map<string, Snap>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await browserClient().from("watchlists").select("ticker").order("created_at");
    if (err) return setError("Watchlist gagal dimuat. Coba muat ulang halaman.");
    const list = (data ?? []).map((r) => r.ticker as string);
    setTickers(list);
    setSnaps(await fetchSnapshots(list).catch(() => new Map()));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat data saat bagian ini tampil
    void load();
  }, [load]);

  async function remove(ticker: string) {
    const { error: err } = await browserClient().from("watchlists").delete().eq("ticker", ticker);
    if (err) return setError("Gagal menghapus. Coba lagi.");
    setTickers((t) => t?.filter((x) => x !== ticker) ?? null);
  }

  if (error) return <p role="alert" className="font-semibold down">{error}</p>;
  if (!tickers) return <p role="status" className="text-ink-soft">Memuat watchlist…</p>;
  if (tickers.length === 0) {
    return (
      <p className="text-ink-soft">
        Watchlist masih kosong. Buka halaman saham, lalu pilih &quot;Simpan ke watchlist&quot;.{" "}
        <Link href="/saham" className="link text-ink">
          Buka daftar saham
        </Link>
      </p>
    );
  }

  return (
    <div className="relative overflow-x-auto border-t-2 border-ink">
      <table className="w-full min-w-[20rem] border-collapse text-left">
        <caption className="sr-only">Saham di watchlist</caption>
        <thead>
          <tr className="border-b border-ink text-sm">
            <th scope="col" className="px-2 py-2">Saham</th>
            <th scope="col" className="px-2 py-2 text-right">Harga</th>
            <th scope="col" className="px-2 py-2 text-right">1 hari</th>
            <th scope="col" className="hidden px-2 py-2 text-right sm:table-cell">RSI 14</th>
            <th scope="col" className="px-2 py-2"><span className="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          {tickers.map((t) => {
            const s = snaps.get(t);
            return (
              <tr key={t} className="border-b border-rule">
                <td className="px-2 py-3">
                  <Link href={`/saham/${t}`} className="font-semibold hover:underline">
                    {t}
                  </Link>
                  <span className="block max-w-[9rem] truncate text-sm text-ink-soft sm:max-w-none">{index?.get(t)?.name}</span>
                </td>
                <td className="num px-2 py-3 text-right">{formatRupiah(s?.close)}</td>
                <td className="px-2 py-3 text-right"><Change value={s?.change_1d_pct ?? null} decimals={1} /></td>
                <td className="num hidden px-2 py-3 text-right sm:table-cell">{formatNumber(s?.rsi14, 1)}</td>
                <td className="px-2 py-3 text-right">
                  <button type="button" className="link min-h-11 text-sm" onClick={() => remove(t)} aria-label={`Hapus ${t} dari watchlist`}>
                    Hapus
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-ink-soft">Harga penutupan terakhir.</p>
    </div>
  );
}
