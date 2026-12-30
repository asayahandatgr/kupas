import { wibDate } from "@/lib/live";

export type AlertRule = { direction: "above" | "below"; price: number; created_at: string };
export type DayBar = { ticker: string; date: string; high: number; low: number; close: number };

/** Notifikasi terpicu kalau high (untuk "naik ke") atau low (untuk "turun ke") hari itu menyentuh harga. */
export function isTriggered(alert: AlertRule, bar: DayBar): boolean {
  // Hanya candle sejak hari notifikasi dipasang yang dihitung.
  if (bar.date < wibDate(Math.floor(Date.parse(alert.created_at) / 1000))) return false;
  return alert.direction === "above" ? bar.high >= alert.price : bar.low <= alert.price;
}
