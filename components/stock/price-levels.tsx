import { formatDate, formatNumber, formatRupiah } from "@/lib/format";
import { LEVEL_LABELS, levelNote, type PriceLevel } from "@/lib/levels";

type Props = { levels: PriceLevel[]; close: number; closeDate: string };

/**
 * Peta level harga, disusun seperti tangga dari harga tertinggi ke terendah,
 * dengan harga penutupan terakhir sebagai patokan di tengahnya.
 */
export function PriceLevels({ levels, close, closeDate }: Props) {
  if (levels.length === 0) {
    return <p className="text-ink-soft">Data harga belum cukup untuk menghitung level.</p>;
  }
  const above = levels.filter((l) => l.price > close);
  const below = levels.filter((l) => l.price <= close);

  return (
    <ol className="border-t-2 border-ink" aria-label="Level harga dari tertinggi ke terendah">
      {above.map((l) => (
        <LevelRow key={`${l.kind}-${l.price}`} level={l} />
      ))}
      <li className="flex items-baseline justify-between gap-3 border-y-2 border-ink bg-surface px-2 py-3">
        <span className="font-semibold">
          Harga penutupan <span className="font-normal text-ink-soft">{formatDate(closeDate, true)}</span>
        </span>
        <span className="num text-lg font-semibold">
          <span className="stabilo">{formatRupiah(close)}</span>
        </span>
      </li>
      {below.map((l) => (
        <LevelRow key={`${l.kind}-${l.price}`} level={l} />
      ))}
    </ol>
  );
}

function LevelRow({ level: l }: { level: PriceLevel }) {
  const zone = l.high - l.low >= 1;
  const side = l.distancePct > 0 ? "di atas" : "di bawah";
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-b border-rule px-2 py-3">
      <div>
        <p className="font-semibold">{LEVEL_LABELS[l.kind]}</p>
        <p className="mt-0.5 text-sm text-ink-soft">{levelNote(l)}</p>
        {l.lastDate && <p className="mt-0.5 text-xs text-ink-soft">Terakhir {formatDate(l.lastDate, true)}</p>}
      </div>
      <div className="text-right">
        <p className="num font-semibold">
          {zone ? `${formatRupiah(l.low)}–${formatNumber(l.high)}` : formatRupiah(l.price)}
        </p>
        <p className="num text-sm text-ink-soft">
          {formatNumber(Math.abs(l.distancePct), 1)}% {side}
        </p>
      </div>
    </li>
  );
}
