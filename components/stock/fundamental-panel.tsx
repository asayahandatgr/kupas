import type { FundamentalRow } from "@/lib/data/fundamentals";
import { formatCompact, formatDate, formatNumber } from "@/lib/format";

type Props = { f: (FundamentalRow & { updated_at: string }) | null; ticker: string };

const rp = (n: number | null) => (n === null ? "–" : `${n < 0 ? "-" : ""}Rp${formatCompact(Math.abs(n))}`);

/** Ringkasan fundamental dengan penjelasan singkat tiap angka untuk pemula. */
export function FundamentalPanel({ f, ticker }: Props) {
  if (!f) {
    return (
      <p className="text-ink-soft">
        Data fundamental {ticker} belum tersedia di sumber data. Biasanya karena saham baru tercatat atau sedang
        disuspensi.
      </p>
    );
  }
  const lastIncome = f.net_income.at(-1) ?? null;
  const items: { label: string; value: string; note: string }[] = [
    { label: "Kapitalisasi pasar", value: rp(f.market_cap), note: "Harga saham × jumlah saham. Gambaran besar kecilnya perusahaan." },
    {
      label: "PER",
      value: f.pe === null ? (lastIncome && lastIncome.value < 0 ? "rugi" : "–") : `${formatNumber(f.pe, 1)}×`,
      note: "Harga dibagi laba per saham setahun terakhir. Semakin besar, semakin mahal dibanding labanya.",
    },
    { label: "PBV", value: f.pbv === null ? "–" : `${formatNumber(f.pbv, 2)}×`, note: "Harga dibagi nilai buku (aset dikurangi utang) per saham." },
    {
      label: "Dividend yield",
      value: f.dividend_yield === null ? "–" : `${formatNumber(f.dividend_yield, 2)}%`,
      note: "Dividen setahun dibagi harga saham sekarang.",
    },
    { label: "ROE", value: f.roe === null ? "–" : `${formatNumber(f.roe, 1)}%`, note: "Laba dibagi modal pemegang saham. Seberapa efisien modal menghasilkan laba." },
    {
      label: "Utang terhadap ekuitas",
      value: f.der === null ? "–" : `${formatNumber(f.der, 0)}%`,
      note: "Total utang dibanding modal sendiri. Untuk bank, angka ini biasanya tidak dipakai.",
    },
  ];

  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-6">
        {items.map((it) => (
          <div key={it.label} className="border-b border-rule py-3">
            <dt className="text-sm text-ink-soft">{it.label}</dt>
            <dd className="num mt-0.5 text-lg font-semibold">{it.value}</dd>
            <dd className="text-xs text-ink-soft">{it.note}</dd>
          </div>
        ))}
      </dl>

      {f.net_income.length > 0 && (
        <div className="mt-5">
          <p className="font-semibold">Laba bersih per tahun</p>
          <IncomeBars rows={f.net_income} ticker={ticker} />
        </div>
      )}
      <p className="mt-3 text-xs text-ink-soft">
        Sumber: Yahoo Finance, diperbarui {formatDate(f.updated_at.slice(0, 10), true)}. Angka bisa terlambat atau keliru;
        cocokkan dengan laporan keuangan di situs BEI sebelum dipakai.
      </p>
    </div>
  );
}

function IncomeBars({ rows, ticker }: { rows: { year: number; value: number }[]; ticker: string }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
  return (
    <ul className="mt-2 space-y-1.5" aria-label={`Laba bersih ${ticker} per tahun`}>
      {rows.map((r) => {
        const width = Math.max(2, (Math.abs(r.value) / max) * 100);
        const loss = r.value < 0;
        return (
          <li key={r.year} className="grid grid-cols-[3rem_1fr_6.5rem] items-center gap-2 text-sm">
            <span className="num text-ink-soft">{r.year}</span>
            <span className="h-3 bg-rule/50" aria-hidden="true">
              <span className={`block h-3 ${loss ? "bg-down" : "bg-ink"}`} style={{ width: `${width}%` }} />
            </span>
            <span className={`num text-right font-semibold ${loss ? "down" : ""}`}>
              {loss ? "rugi " : ""}
              {rp(Math.abs(r.value))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
