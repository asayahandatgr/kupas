"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Change } from "@/components/stock/change";
import { formatCompact, formatNumber, formatRupiah } from "@/lib/format";
import { countActive, matches, SCREENER_EXAMPLES, type Range, type ScreenerFilter, type ScreenerRow, type Side } from "@/lib/screener";

type SortKey = "ticker" | "close" | "change1d" | "value20" | "pe" | "pbv" | "dividendYield" | "rsi14";
const COLS: { key: SortKey; label: string; className?: string }[] = [
  { key: "close", label: "Harga" },
  { key: "change1d", label: "1 hari" },
  { key: "value20", label: "Transaksi/hari", className: "hidden md:table-cell" },
  { key: "pe", label: "PER", className: "hidden sm:table-cell" },
  { key: "pbv", label: "PBV", className: "hidden sm:table-cell" },
  { key: "dividendYield", label: "Dividen", className: "hidden lg:table-cell" },
  { key: "rsi14", label: "RSI 14" },
];
const PAGE = 100;

const num = (v: string): number | undefined => {
  const n = Number(v.replace(",", "."));
  return v.trim() === "" || !Number.isFinite(n) ? undefined : n;
};

export function Screener({ rows, sectors }: { rows: ScreenerRow[]; sectors: string[] }) {
  const id = useId();
  const [f, setF] = useState<ScreenerFilter>({});
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "value20", dir: "desc" });
  const [limit, setLimit] = useState(PAGE);

  const results = useMemo(() => {
    const out = rows.filter((r) => matches(r, f));
    const k = sort.key;
    const factor = sort.dir === "asc" ? 1 : -1;
    return out.sort((a, b) => {
      if (k === "ticker") return a.ticker.localeCompare(b.ticker) * factor;
      const av = a[k];
      const bv = b[k];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return ((av as number) - (bv as number)) * factor;
    });
  }, [rows, f, sort]);

  function setRange(key: keyof ScreenerFilter, part: "min" | "max", value: string) {
    setInputs((s) => ({ ...s, [`${key}.${part}`]: value }));
    setF((prev) => ({ ...prev, [key]: { ...((prev[key] as Range) ?? {}), [part]: num(value) } }));
    setLimit(PAGE);
  }
  function setValue<K extends keyof ScreenerFilter>(key: K, value: ScreenerFilter[K], raw?: string) {
    if (raw !== undefined) setInputs((s) => ({ ...s, [key]: raw }));
    setF((prev) => ({ ...prev, [key]: value }));
    setLimit(PAGE);
  }
  function applyExample(filter: ScreenerFilter) {
    setF(filter);
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(filter)) {
      if (v && typeof v === "object") {
        if ((v as Range).min !== undefined) next[`${k}.min`] = String((v as Range).min);
        if ((v as Range).max !== undefined) next[`${k}.max`] = String((v as Range).max);
      } else if (typeof v === "number") next[k] = k === "minValue20" ? String(v / 1e9) : String(v);
    }
    setInputs(next);
    setLimit(PAGE);
  }
  function reset() {
    setF({});
    setInputs({});
    setLimit(PAGE);
  }

  const rangeField = (key: keyof ScreenerFilter, label: string, unit = "") => (
    <fieldset className="min-w-0">
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(["min", "max"] as const).map((part) => (
          <div key={part}>
            <label htmlFor={`${id}-${key}-${part}`} className="sr-only">
              {label} {part === "min" ? "minimal" : "maksimal"}
            </label>
            <input
              id={`${id}-${key}-${part}`}
              className="field num"
              inputMode="decimal"
              placeholder={part === "min" ? `min${unit}` : `maks${unit}`}
              value={inputs[`${key}.${part}`] ?? ""}
              onChange={(e) => setRange(key, part, e.target.value)}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );

  const sideField = (key: "sma50" | "sma200", label: string) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="label">{label}</label>
      <select id={`${id}-${key}`} className="field" value={f[key] ?? "any"} onChange={(e) => setValue(key, e.target.value as Side)}>
        <option value="any">Bebas</option>
        <option value="above">Harga di atas garis</option>
        <option value="below">Harga di bawah garis</option>
      </select>
    </div>
  );

  const active = countActive(f);

  return (
    <div>
      <section aria-labelledby={`${id}-ex`}>
        <h2 id={`${id}-ex`} className="text-xl">Contoh filter</h2>
        <p className="mt-1 text-sm text-ink-soft">Contoh kriteria untuk belajar memakai screener, bukan daftar saham yang disarankan.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {SCREENER_EXAMPLES.map((ex) => (
            <li key={ex.label}>
              <button type="button" onClick={() => applyExample(ex.filter)} className="w-full rounded-[3px] border border-rule bg-surface p-3 text-left hover:border-ink">
                <span className="block font-semibold">{ex.label}</span>
                <span className="mt-0.5 block text-sm text-ink-soft">{ex.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={`${id}-f`} className="mt-10 border-t-2 border-ink pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={`${id}-f`} className="text-xl">Kriteria</h2>
          {active > 0 && <button type="button" className="link min-h-11 text-sm" onClick={reset}>Hapus semua kriteria ({active})</button>}
        </div>

        <h3 className="mt-4 font-sans text-sm font-semibold text-ink-soft">Umum</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor={`${id}-sector`} className="label">Sektor</label>
            <select id={`${id}-sector`} className="field" value={f.sector ?? ""} onChange={(e) => setValue("sector", e.target.value || undefined)}>
              <option value="">Semua sektor</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-val`} className="label">Transaksi/hari minimal (Rp miliar)</label>
            <input id={`${id}-val`} className="field num" inputMode="decimal" placeholder="contoh 1" value={inputs.minValue20 ?? ""}
              onChange={(e) => { const n = num(e.target.value); setValue("minValue20", n === undefined ? undefined : n * 1e9, e.target.value); }} />
          </div>
          {rangeField("close", "Harga (Rp)")}
          <label className="flex min-h-11 items-center gap-2 self-end">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={!!f.lq45Only} onChange={(e) => setValue("lq45Only", e.target.checked)} />
            Hanya LQ45
          </label>
        </div>

        <h3 className="mt-6 font-sans text-sm font-semibold text-ink-soft">Teknikal</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rangeField("change1d", "Perubahan 1 hari (%)")}
          {rangeField("change1m", "Perubahan 1 bulan (%)")}
          {rangeField("change1y", "Perubahan 1 tahun (%)")}
          {rangeField("rsi14", "RSI 14")}
          {sideField("sma50", "Posisi terhadap SMA 50")}
          {sideField("sma200", "Posisi terhadap SMA 200")}
          <div>
            <label htmlFor={`${id}-high`} className="label">Paling jauh di bawah tertinggi 52 minggu (%)</label>
            <input id={`${id}-high`} className="field num" inputMode="decimal" placeholder="contoh 10" value={inputs.maxFromHigh52 ?? ""}
              onChange={(e) => setValue("maxFromHigh52", num(e.target.value), e.target.value)} />
          </div>
        </div>

        <h3 className="mt-6 font-sans text-sm font-semibold text-ink-soft">Fundamental</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rangeField("pe", "PER (×)")}
          {rangeField("pbv", "PBV (×)")}
          <div>
            <label htmlFor={`${id}-dy`} className="label">Dividend yield minimal (%)</label>
            <input id={`${id}-dy`} className="field num" inputMode="decimal" value={inputs.minDividendYield ?? ""}
              onChange={(e) => setValue("minDividendYield", num(e.target.value), e.target.value)} />
          </div>
          <div>
            <label htmlFor={`${id}-roe`} className="label">ROE minimal (%)</label>
            <input id={`${id}-roe`} className="field num" inputMode="decimal" value={inputs.minRoe ?? ""}
              onChange={(e) => setValue("minRoe", num(e.target.value), e.target.value)} />
          </div>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={!!f.profitableOnly} onChange={(e) => setValue("profitableOnly", e.target.checked)} />
            Laba bersih tahun terakhir positif
          </label>
        </div>
      </section>

      <section aria-labelledby={`${id}-r`} className="mt-10">
        <h2 id={`${id}-r`} className="text-xl">
          Hasil: <span className="stabilo num">{results.length}</span> dari {rows.length} saham
        </h2>
        {results.length === 0 ? (
          <div className="mt-3 border-y border-rule py-6">
            <p className="font-semibold">Tidak ada saham yang memenuhi semua kriteria.</p>
            <p className="mt-1 text-sm text-ink-soft">Longgarkan salah satu kriteria, misalnya rentang angka atau sektor.</p>
            <button type="button" className="btn btn-secondary mt-3" onClick={reset}>Hapus semua kriteria</button>
          </div>
        ) : (
          <>
            <div className="relative mt-3 overflow-x-auto border-t-2 border-ink">
              <table className="w-full min-w-[18rem] border-collapse text-left text-sm">
                <caption className="sr-only">Hasil screener. Pilih judul kolom untuk mengurutkan.</caption>
                <thead>
                  <tr className="border-b border-ink">
                    <Th k="ticker" label="Saham" sort={sort} setSort={setSort} />
                    {COLS.map((c) => <Th key={c.key} k={c.key} label={c.label} sort={sort} setSort={setSort} numeric className={c.className} />)}
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, limit).map((r) => (
                    <tr key={r.ticker} className="relative border-b border-rule hover:bg-surface focus-within:bg-surface">
                      <td className="px-1.5 py-2.5 sm:px-2">
                        <Link href={`/saham/${r.ticker}`} className="font-semibold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink">
                          {r.ticker}
                        </Link>
                        <span className="block max-w-[7.5rem] truncate text-xs text-ink-soft sm:max-w-[14rem]">{r.name}</span>
                      </td>
                      <td className="num px-1.5 py-2.5 text-right sm:px-2">{formatRupiah(r.close)}</td>
                      <td className="px-1.5 py-2.5 text-right sm:px-2"><Change value={r.change1d} decimals={1} /></td>
                      <td className="num hidden px-2 py-2.5 text-right md:table-cell">{r.value20 === null ? "–" : `Rp${formatCompact(r.value20)}`}</td>
                      <td className="num hidden px-2 py-2.5 text-right sm:table-cell">{r.pe !== null && r.pe > 0 ? formatNumber(r.pe, 1) : "–"}</td>
                      <td className="num hidden px-2 py-2.5 text-right sm:table-cell">{r.pbv !== null && r.pbv > 0 ? formatNumber(r.pbv, 2) : "–"}</td>
                      <td className="num hidden px-2 py-2.5 text-right lg:table-cell">{r.dividendYield === null ? "–" : `${formatNumber(r.dividendYield, 1)}%`}</td>
                      <td className="num px-1.5 py-2.5 text-right sm:px-2">{formatNumber(r.rsi14, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {results.length > limit && (
              <button type="button" className="btn btn-secondary mt-4" onClick={() => setLimit((n) => n + PAGE)}>
                Tampilkan {Math.min(PAGE, results.length - limit)} lagi
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Th({ k, label, sort, setSort, numeric = false, className = "" }: {
  k: SortKey; label: string; numeric?: boolean; className?: string;
  sort: { key: SortKey; dir: "asc" | "desc" }; setSort: (s: { key: SortKey; dir: "asc" | "desc" }) => void;
}) {
  const active = sort.key === k;
  return (
    <th scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={`px-1 py-1 font-semibold ${numeric ? "text-right" : ""} ${className}`}>
      <button type="button" className={`inline-flex min-h-11 items-center gap-1 px-1 hover:underline ${numeric ? "flex-row-reverse" : ""}`}
        onClick={() => setSort(active ? { key: k, dir: sort.dir === "asc" ? "desc" : "asc" } : { key: k, dir: k === "ticker" ? "asc" : "desc" })}>
        <span className={active ? "underline decoration-2 underline-offset-4" : undefined}>{label}</span>
        <span aria-hidden="true" className="w-3 text-xs">{active ? (sort.dir === "asc" ? "↑" : "↓") : ""}</span>
      </button>
    </th>
  );
}
