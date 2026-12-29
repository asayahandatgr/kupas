"use client";

import { Change } from "@/components/stock/change";
import { formatDate, formatRupiah } from "@/lib/format";
import { isLiveNewer, liveTimeNote } from "@/lib/live";
import { useLiveQuote } from "./live-quote-context";

type Props = { close: number; changePct: number | null; closeDate: string };

/**
 * Harga di header halaman detail. Saat bursa buka, harga sementara (tertunda sekitar 10 menit)
 * menggantikan harga penutupan, dan harga penutupan tetap ditulis sebagai pembanding.
 */
export function LivePrice({ close, changePct, closeDate }: Props) {
  const { quote, status } = useLiveQuote();
  const live = isLiveNewer(quote, closeDate) ? quote : null;

  return (
    <div className="sm:text-right">
      <p className="text-sm text-ink-soft">
        {live ? (live.marketOpen ? "Harga sementara" : "Harga akhir sesi") : `Harga penutupan ${formatDate(closeDate, true)}`}
      </p>
      <p className="mt-1 text-3xl font-semibold sm:text-4xl">
        <span className="stabilo num">{formatRupiah(live ? live.price : close)}</span>
      </p>
      <p className="mt-1">
        <Change value={live ? live.changePct : changePct} />{" "}
        <span className="text-sm text-ink-soft">dari penutupan sebelumnya</span>
      </p>
      {live ? (
        <p className="mt-1 max-w-xs text-xs text-ink-soft sm:ml-auto">
          Data {liveTimeNote(live)}. Penutupan {formatDate(closeDate, true)}: {formatRupiah(close)}.
        </p>
      ) : (
        status === "error" && (
          <p className="mt-1 max-w-xs text-xs text-ink-soft sm:ml-auto">Harga terkini tidak tersedia saat ini.</p>
        )
      )}
    </div>
  );
}
