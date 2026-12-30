"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Sparkline } from "@/components/charts/sparkline";
import { useLiveQuotes } from "@/components/live/use-live-quotes";
import { Change } from "@/components/stock/change";
import { formatCompact, formatNumber, formatRupiah } from "@/lib/format";
import { isLiveNewer, liveLabel, type LiveQuote } from "@/lib/live";
import { rsiZone } from "@/lib/rsi-zone";

export type StockRow = {
  ticker: string;
  name: string;
  sector: string;
  isLq45: boolean;
  close: number | null;
  change1d: number | null;
  rsi14: number | null;
  /** Rata-rata nilai transaksi 20 hari (Rp). */
  value20: number | null;
  sparkline: number[];
};

type SortKey = "ticker" | "close" | "change1d" | "rsi14" | "value20";
type Sort = { key: SortKey; dir: "asc" | "desc" };
type Scope = "all" | "lq45";

const PAGE_SIZE = 50;

const LABELS: Record<SortKey, string> = {
  ticker: "Saham",
  close: "Harga",
  change1d: "1 hari",
  rsi14: "RSI 14",
  value20: "Transaksi/hari",
};

export function StockTable({
  rows: baseRows,
  sectors,
  closeDate = null,
  live: liveEnabled = false,
}: {
  rows: StockRow[];
  sectors: string[];
  closeDate?: string | null;
  live?: boolean;
}) {
  const ids = useId();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [sector, setSector] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "value20", dir: "desc" });
  const [limit, setLimit] = useState(PAGE_SIZE);

  // Urutan dan filter memakai harga penutupan, supaya baris tidak berpindah tempat setiap menit.
  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = baseRows.filter(
      (r) =>
        (scope === "all" || r.isLq45) &&
        (!sector || r.sector === sector) &&
        (!q || r.ticker.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)),
    );
    const factor = sort.dir === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      if (sort.key === "ticker") return a.ticker.localeCompare(b.ticker) * factor;
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // data kosong selalu di bawah
      if (bv === null) return -1;
      return (av - bv) * factor;
    });
  }, [baseRows, query, scope, sector, sort]);

  const visible = ordered.slice(0, limit);
  // Harga sementara hanya diminta untuk baris yang terlihat (maksimal 300, batas endpoint).
  const visibleKey = visible.map((r) => r.ticker).join(",");
  const liveKey = visible
    .slice(0, 300)
    .map((r) => r.ticker)
    .join(",");
  const { quotes } = useLiveQuotes(liveEnabled && liveKey ? `/api/live?tickers=${liveKey}` : "", 400);

  // Selama jam bursa, harga dan perubahan 1 hari diganti harga sementara (tertunda sekitar 10 menit).
  const { rows, liveInfo } = useMemo(() => {
    let latest: LiveQuote | null = null;
    const merged: StockRow[] = [];
    for (const r of visible) {
      const q = quotes.get(r.ticker);
      if (!isLiveNewer(q, closeDate)) {
        merged.push(r);
        continue;
      }
      if (!latest || q.time > latest.time) latest = q;
      merged.push({ ...r, close: q.price, change1d: q.changePct });
    }
    return { rows: merged, liveInfo: latest };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- visibleKey mewakili isi `visible`
  }, [visibleKey, quotes, closeDate]);

  function toggle(key: SortKey) {
    setLimit(PAGE_SIZE);
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "ticker" ? "asc" : "desc" },
    );
  }

  function resetFilters() {
    setQuery("");
    setScope("all");
    setSector("");
    setLimit(PAGE_SIZE);
  }

  const filtersActive = query !== "" || scope !== "all" || sector !== "";

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] lg:grid-cols-[minmax(0,20rem)_minmax(0,14rem)_auto] lg:items-end">
        <div>
          <label htmlFor={`${ids}-q`} className="label">
            Cari kode atau nama
          </label>
          <input
            id={`${ids}-q`}
            type="search"
            className="field"
            placeholder="BBCA atau Bank Central Asia"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE_SIZE);
            }}
            autoComplete="off"
          />
        </div>
        <div>
          <label htmlFor={`${ids}-sector`} className="label">
            Sektor
          </label>
          <select
            id={`${ids}-sector`}
            className="field"
            value={sector}
            onChange={(e) => {
              setSector(e.target.value);
              setLimit(PAGE_SIZE);
            }}
          >
            <option value="">Semua sektor</option>
            {sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div role="group" aria-label="Kelompok saham" className="flex gap-1 sm:col-span-2 lg:col-span-1">
          {(
            [
              ["all", "Semua saham"],
              ["lq45", "LQ45 saja"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => {
                setScope(value);
                setLimit(PAGE_SIZE);
              }}
              className={`min-h-11 rounded-[3px] border px-3 text-sm font-semibold ${
                scope === value ? "border-ink bg-ink text-paper" : "border-rule bg-surface hover:border-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-ink-soft" aria-live="polite">
        {ordered.length} saham, urut {LABELS[sort.key].toLowerCase()} {sort.dir === "asc" ? "naik" : "turun"}.
        {filtersActive && (
          <>
            {" "}
            <button type="button" onClick={resetFilters} className="link min-h-11 text-ink">
              Hapus filter
            </button>
          </>
        )}
      </p>

      {liveInfo && (
        <p className="mt-2 text-sm">
          <span className="font-semibold">{liveInfo.marketOpen ? "Bursa buka." : "Sesi hari ini selesai."}</span>{" "}
          <span className="text-ink-soft">{liveLabel(liveInfo)}. RSI dan urutan tetap memakai harga penutupan.</span>
        </p>
      )}

      <div className="relative mt-3 overflow-x-auto border-t-2 border-ink">
        <table className="w-full min-w-[18rem] border-collapse text-left">
          <caption className="sr-only">
            Daftar saham Bursa Efek Indonesia. Pilih judul kolom untuk mengurutkan. Pilih kode saham untuk membuka
            grafiknya.
          </caption>
          <thead>
            <tr className="border-b border-ink text-sm">
              <SortHeader k="ticker" sort={sort} onSort={toggle} />
              <th scope="col" className="hidden px-2 py-2 font-semibold lg:table-cell">
                Sektor
              </th>
              <SortHeader k="close" numeric sort={sort} onSort={toggle} />
              <SortHeader k="change1d" numeric sort={sort} onSort={toggle} />
              <th scope="col" className="hidden px-2 py-2 font-semibold sm:table-cell">
                1 bulan
              </th>
              <SortHeader k="value20" numeric sort={sort} onSort={toggle} className="hidden md:table-cell" />
              <SortHeader k="rsi14" numeric sort={sort} onSort={toggle} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const zone = rsiZone(r.rsi14);
              return (
                <tr key={r.ticker} className="relative border-b border-rule hover:bg-surface focus-within:bg-surface">
                  <td className="px-1.5 py-3 align-top sm:px-2">
                    <Link
                      href={`/saham/${r.ticker}`}
                      className="font-semibold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink"
                    >
                      {r.ticker}
                    </Link>
                    {r.isLq45 && (
                      <span className="ml-1.5 rounded-[3px] border border-rule px-1 text-xs text-ink-soft">LQ45</span>
                    )}
                    <span className="block max-w-[7.5rem] truncate text-sm text-ink-soft sm:max-w-[16rem]">{r.name}</span>
                  </td>
                  <td className="hidden px-2 py-3 align-top text-sm text-ink-soft lg:table-cell">{r.sector}</td>
                  <td className="num px-1.5 py-3 text-right align-top sm:px-2">{formatRupiah(r.close)}</td>
                  <td className="px-1.5 py-3 text-right align-top sm:px-2">
                    <Change value={r.change1d} decimals={1} />
                  </td>
                  <td className="hidden px-2 py-3 align-top sm:table-cell">
                    <Sparkline values={r.sparkline} label={`Harga ${r.ticker}`} />
                  </td>
                  <td className="num hidden px-2 py-3 text-right align-top text-sm md:table-cell">
                    {r.value20 === null ? "–" : `Rp${formatCompact(r.value20)}`}
                  </td>
                  <td className="px-1.5 py-3 text-right align-top sm:px-2">
                    <span className="num">{formatNumber(r.rsi14, 1)}</span>
                    {zone && <span className="block text-xs text-ink-soft">{zone}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {ordered.length > limit && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-secondary" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            Tampilkan {Math.min(PAGE_SIZE, ordered.length - limit)} saham lagi
          </button>
          <p className="text-sm text-ink-soft">
            Menampilkan {visible.length} dari {ordered.length}
          </p>
        </div>
      )}

      {ordered.length === 0 && (
        <div className="border-b border-rule py-8">
          <p className="font-semibold">
            {baseRows.length === 0 ? "Belum ada data saham." : "Tidak ada saham yang cocok dengan filter ini."}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {baseRows.length === 0
              ? "Data muncul setelah pembaruan harian pertama selesai."
              : "Coba kode 4 huruf seperti BBCA, sebagian nama perusahaan, atau sektor lain."}
          </p>
          {baseRows.length > 0 && (
            <button type="button" className="btn btn-secondary mt-3" onClick={resetFilters}>
              Hapus filter
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SortHeader({
  k,
  numeric = false,
  sort,
  onSort,
  className = "",
}: {
  k: SortKey;
  numeric?: boolean;
  sort: Sort;
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === k;
  const ariaSort = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
  return (
    <th scope="col" aria-sort={ariaSort} className={`px-1 py-1 font-semibold ${numeric ? "text-right" : ""} ${className}`}>
      <button
        type="button"
        onClick={() => onSort(k)}
        className={`inline-flex min-h-11 items-center gap-1 rounded-[3px] px-1 hover:underline hover:underline-offset-4 ${
          numeric ? "flex-row-reverse" : ""
        }`}
      >
        <span className={active ? "underline decoration-2 underline-offset-4" : undefined}>{LABELS[k]}</span>
        <span aria-hidden="true" className="w-3 text-xs">
          {active ? (sort.dir === "asc" ? "↑" : "↓") : ""}
        </span>
      </button>
    </th>
  );
}
