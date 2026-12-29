"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Sparkline } from "@/components/charts/sparkline";
import { Change } from "@/components/stock/change";
import { useLiveQuotes } from "@/components/live/use-live-quotes";
import { formatNumber, formatRupiah } from "@/lib/format";
import { isLiveNewer, liveLabel, type LiveQuote } from "@/lib/live";
import { rsiZone } from "@/lib/rsi-zone";

export type StockRow = {
  ticker: string;
  name: string;
  sector: string;
  close: number | null;
  change1d: number | null;
  rsi14: number | null;
  sparkline: number[];
};

type SortKey = "ticker" | "close" | "change1d" | "rsi14";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "ticker", label: "Saham", numeric: false },
  { key: "close", label: "Harga", numeric: true },
  { key: "change1d", label: "1 hari", numeric: true },
  { key: "rsi14", label: "RSI 14", numeric: true },
];

export function StockTable({
  rows: baseRows,
  emptyHint,
  closeDate = null,
  live: liveEnabled = false,
}: {
  rows: StockRow[];
  emptyHint?: string;
  closeDate?: string | null;
  live?: boolean;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "ticker", dir: "asc" });
  const { quotes } = useLiveQuotes(liveEnabled ? "/api/live" : "");

  // Selama jam bursa, harga dan perubahan 1 hari diganti harga sementara (tertunda sekitar 10 menit).
  const { rows, liveInfo } = useMemo(() => {
    let latest: LiveQuote | null = null;
    const merged: StockRow[] = [];
    for (const r of baseRows) {
      const q = quotes.get(r.ticker);
      if (!isLiveNewer(q, closeDate)) {
        merged.push(r);
        continue;
      }
      if (!latest || q.time > latest.time) latest = q;
      merged.push({ ...r, close: q.price, change1d: q.changePct });
    }
    return { rows: merged, liveInfo: latest };
  }, [baseRows, quotes, closeDate]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? rows.filter((r) => r.ticker.toLowerCase().includes(q) || r.name.toLowerCase().includes(q))
      : rows;
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sort.key === "ticker") return a.ticker.localeCompare(b.ticker) * factor;
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // data kosong selalu di bawah
      if (bv === null) return -1;
      return (av - bv) * factor;
    });
  }, [rows, query, sort]);

  function toggle(key: SortKey) {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "ticker" ? "asc" : "desc" },
    );
  }

  const sortedBy = COLUMNS.find((c) => c.key === sort.key)!;

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <label htmlFor={searchId} className="label">
            Cari kode atau nama
          </label>
          <input
            id={searchId}
            type="search"
            className="field"
            placeholder="BBCA atau Bank Central Asia"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <p className="text-sm text-ink-soft" aria-live="polite">
          {visible.length} dari {rows.length} saham, urut {sortedBy.label.toLowerCase()}{" "}
          {sort.dir === "asc" ? "naik" : "turun"}
        </p>
      </div>

      {liveInfo && (
        <p className="mt-4 text-sm">
          <span className="font-semibold">{liveInfo.marketOpen ? "Bursa buka." : "Sesi hari ini selesai."}</span>{" "}
          <span className="text-ink-soft">{liveLabel(liveInfo)}. RSI tetap memakai harga penutupan.</span>
        </p>
      )}

      <div className="mt-4 overflow-x-auto border-t-2 border-ink">
        <table className="w-full min-w-[18rem] border-collapse text-left">
          <caption className="sr-only">
            Daftar saham LQ45. Pilih judul kolom untuk mengurutkan. Pilih kode saham untuk membuka grafiknya.
          </caption>
          <thead>
            <tr className="border-b border-ink text-sm">
              {COLUMNS.slice(0, 1).map((c) => (
                <SortHeader key={c.key} col={c} sort={sort} onSort={toggle} />
              ))}
              <th scope="col" className="hidden px-2 py-2 font-semibold md:table-cell">
                Sektor
              </th>
              {COLUMNS.slice(1, 3).map((c) => (
                <SortHeader key={c.key} col={c} sort={sort} onSort={toggle} />
              ))}
              <th scope="col" className="hidden px-2 py-2 font-semibold sm:table-cell">
                1 bulan
              </th>
              <SortHeader col={COLUMNS[3]} sort={sort} onSort={toggle} />
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const zone = rsiZone(r.rsi14);
              return (
                <tr key={r.ticker} className="relative border-b border-rule hover:bg-surface focus-within:bg-surface">
                  <td className="px-1.5 py-3 sm:px-2 align-top">
                    <Link
                      href={`/saham/${r.ticker}`}
                      className="font-semibold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink"
                    >
                      {r.ticker}
                    </Link>
                    <span className="block max-w-[7.5rem] truncate text-sm text-ink-soft sm:max-w-[16rem]">{r.name}</span>
                  </td>
                  <td className="hidden px-1.5 py-3 sm:px-2 align-top text-sm text-ink-soft md:table-cell">{r.sector}</td>
                  <td className="num px-1.5 py-3 sm:px-2 text-right align-top">{formatRupiah(r.close)}</td>
                  <td className="px-1.5 py-3 sm:px-2 text-right align-top">
                    <Change value={r.change1d} decimals={1} />
                  </td>
                  <td className="hidden px-1.5 py-3 sm:px-2 align-top sm:table-cell">
                    <Sparkline values={r.sparkline} label={`Harga ${r.ticker}`} />
                  </td>
                  <td className="px-1.5 py-3 sm:px-2 text-right align-top">
                    <span className="num">{formatNumber(r.rsi14, 1)}</span>
                    {zone && <span className="block text-xs text-ink-soft">{zone}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {visible.length === 0 && (
        <div className="border-b border-rule py-8">
          <p className="font-semibold">
            {rows.length === 0 ? "Belum ada data saham." : `Tidak ada saham yang cocok dengan "${query}".`}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {rows.length === 0
              ? (emptyHint ?? "Data muncul setelah pembaruan harian pertama selesai.")
              : "Coba kode 4 huruf seperti BBCA, atau sebagian nama perusahaan."}
          </p>
          {rows.length > 0 && (
            <button type="button" className="btn btn-secondary mt-3" onClick={() => setQuery("")}>
              Hapus pencarian
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SortHeader({ col, sort, onSort }: { col: (typeof COLUMNS)[number]; sort: Sort; onSort: (k: SortKey) => void }) {
  const active = sort.key === col.key;
  const ariaSort = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
  return (
    <th scope="col" aria-sort={ariaSort} className={`px-1 py-1 font-semibold ${col.numeric ? "text-right" : ""}`}>
      <button
        type="button"
        onClick={() => onSort(col.key)}
        className={`inline-flex min-h-11 items-center gap-1 rounded-[3px] px-1 hover:underline hover:underline-offset-4 ${
          col.numeric ? "flex-row-reverse" : ""
        }`}
      >
        <span className={active ? "underline decoration-2 underline-offset-4" : undefined}>{col.label}</span>
        <span aria-hidden="true" className="w-3 text-xs">
          {active ? (sort.dir === "asc" ? "↑" : "↓") : ""}
        </span>
      </button>
    </th>
  );
}
