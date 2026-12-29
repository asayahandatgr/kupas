import { Change } from "@/components/stock/change";
import type { SnapshotRow } from "@/lib/data/snapshots";
import { formatCompact, formatRupiah } from "@/lib/format";

/** Statistik ringkas. Semua angka dari snapshot server. */
export function StockStats({ s }: { s: SnapshotRow }) {
  const items: { label: string; value: React.ReactNode }[] = [
    { label: "1 hari", value: <Change value={s.change_1d_pct} /> },
    { label: "1 bulan", value: <Change value={s.change_1m_pct} /> },
    { label: "1 tahun", value: <Change value={s.change_1y_pct} /> },
    { label: "Tertinggi 52 minggu", value: <span className="num">{formatRupiah(s.high_52w)}</span> },
    { label: "Terendah 52 minggu", value: <span className="num">{formatRupiah(s.low_52w)}</span> },
    { label: "Volume rata-rata 20 hari", value: <span className="num">{formatCompact(s.volume_avg20)} lembar</span> },
  ];

  return (
    <dl className="grid grid-cols-2 gap-x-6">
      {items.map((it) => (
        <div key={it.label} className="border-t border-rule py-3">
          <dt className="text-sm text-ink-soft">{it.label}</dt>
          <dd className="mt-0.5 text-lg font-semibold">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
