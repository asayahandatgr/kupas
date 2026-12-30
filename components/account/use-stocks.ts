"use client";

import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

export type StockInfo = { ticker: string; name: string; sector: string };
export type Snap = { ticker: string; date: string; close: number; change_1d_pct: number | null; rsi14: number | null };

let indexPromise: Promise<Map<string, StockInfo>> | null = null;

/** Daftar semua saham (kode, nama, sektor), diambil sekali per kunjungan. */
export function useStockIndex(): Map<string, StockInfo> | null {
  const [index, setIndex] = useState<Map<string, StockInfo> | null>(null);
  useEffect(() => {
    indexPromise ??= (async () => {
      const supabase = browserClient();
      const out = new Map<string, StockInfo>();
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase
          .from("stocks")
          .select("ticker, name, sector")
          .eq("is_listed", true)
          .order("ticker")
          .range(offset, offset + 999);
        if (error) throw error;
        for (const s of data ?? []) out.set(s.ticker, s as StockInfo);
        if (!data || data.length < 1000) break;
      }
      return out;
    })();
    let alive = true;
    indexPromise.then((m) => alive && setIndex(m)).catch(() => (indexPromise = null));
    return () => {
      alive = false;
    };
  }, []);
  return index;
}

/** Snapshot terbaru untuk beberapa saham. */
export async function fetchSnapshots(tickers: string[]): Promise<Map<string, Snap>> {
  if (tickers.length === 0) return new Map();
  const { data, error } = await browserClient()
    .from("stock_snapshots")
    .select("ticker, date, close, change_1d_pct, rsi14")
    .in("ticker", tickers);
  if (error) throw error;
  return new Map(
    (data ?? []).map((r) => [
      r.ticker as string,
      {
        ticker: r.ticker as string,
        date: r.date as string,
        close: Number(r.close),
        change_1d_pct: r.change_1d_pct === null ? null : Number(r.change_1d_pct),
        rsi14: r.rsi14 === null ? null : Number(r.rsi14),
      },
    ]),
  );
}

export function friendlyDbError(err: { code?: string; message?: string } | null): string {
  if (!err) return "Terjadi kesalahan.";
  if (err.code === "23505") return "Saham ini sudah ada di daftar.";
  if (err.code === "P0001") return err.message ?? "Batas jumlah tercapai.";
  if (err.code === "23503") return "Kode saham tidak dikenal.";
  if (err.code === "23514") return "Angka di luar batas yang diizinkan.";
  return "Gagal menyimpan. Coba lagi sebentar lagi.";
}
