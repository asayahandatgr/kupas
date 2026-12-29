/**
 * Harga sementara selama jam bursa. Sumber: Yahoo Finance, tertunda sekitar 10 menit untuk saham BEI.
 * File ini aman dipakai di browser dan server (tanpa akses jaringan).
 */

export const LIVE_DELAY_MINUTES = 10;
export const LIVE_POLL_MS = 60_000;

export type LiveQuote = {
  ticker: string;
  price: number;
  prevClose: number | null;
  changePct: number | null;
  /** Waktu harga terakhir, detik Unix. */
  time: number;
  /** Tanggal bursa harga ini (zona WIB), YYYY-MM-DD. */
  date: string;
  dayOpen: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  /** Sesi reguler sedang berjalan saat data diambil. */
  marketOpen: boolean;
};

export type LiveResponse = { quotes: LiveQuote[]; fetchedAt: number };

const WIB = 7 * 3600;

export function wibDate(unixSeconds: number): string {
  return new Date((unixSeconds + WIB) * 1000).toISOString().slice(0, 10);
}

/**
 * Jendela jam bursa BEI (Senin–Jumat, sekitar 09.00–16.15 WIB), ditambah jeda 15 menit
 * karena data tertunda. Hari libur bursa tidak dikenali di sini; itu ditangani dengan
 * mengecek apakah harga terakhir memang dari hari ini.
 */
export function inTradingWindow(unixSeconds: number): boolean {
  const d = new Date((unixSeconds + WIB) * 1000);
  const day = d.getUTCDay();
  if (day === 0 || day === 6) return false;
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  return minutes >= 8 * 60 + 55 && minutes <= 16 * 60 + 30;
}

/** Bursa dianggap sedang berjalan kalau masih di jam bursa dan harga terakhir dari hari ini. */
export function isMarketOpen(quoteDate: string, nowSeconds: number): boolean {
  return inTradingWindow(nowSeconds) && quoteDate === wibDate(nowSeconds);
}

const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** 10.42 */
export function formatWibTime(unixSeconds: number): string {
  return timeFmt.format(new Date(unixSeconds * 1000));
}

/**
 * Harga sementara dipakai kalau bursa sedang buka, atau kalau harganya dari hari bursa
 * yang lebih baru dari data penutupan di database (sebelum cron pukul 17.00 WIB selesai).
 */
export function isLiveNewer(quote: LiveQuote | null | undefined, closeDate: string | null): quote is LiveQuote {
  if (!quote) return false;
  if (!closeDate) return true;
  return quote.marketOpen ? quote.date >= closeDate : quote.date > closeDate;
}

export function liveLabel(quote: LiveQuote): string {
  return `Harga sementara ${liveTimeNote(quote)}`;
}

/** "pukul 10.42 WIB, tertunda sekitar 10 menit" atau keterangan akhir sesi. */
export function liveTimeNote(quote: LiveQuote): string {
  const time = formatWibTime(quote.time);
  return quote.marketOpen
    ? `pukul ${time} WIB, tertunda sekitar ${LIVE_DELAY_MINUTES} menit`
    : `pukul ${time} WIB (akhir sesi). Harga penutupan resmi masuk sekitar pukul 17.00 WIB`;
}
