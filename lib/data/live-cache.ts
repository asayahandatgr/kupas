import "server-only";
import { cacheLife } from "next/cache";
import type { LiveQuote } from "@/lib/live";
import { fetchLiveQuote, fetchLiveQuotes } from "./live-yahoo";

/**
 * Disimpan 60 detik di server, jadi seramai apa pun pengunjungnya,
 * Yahoo dipanggil paling banyak sekali per menit per kelompok saham.
 */
const LIVE_PROFILE = { stale: 30, revalidate: 60, expire: 120 };

export async function getLiveQuote(ticker: string): Promise<LiveQuote> {
  "use cache";
  cacheLife(LIVE_PROFILE);
  return fetchLiveQuote(ticker);
}

/** Satu kelompok tetap berisi sampai 15 saham, diambil dengan satu request spark. */
export async function getLiveChunk(tickers: string[]): Promise<LiveQuote[]> {
  "use cache";
  cacheLife(LIVE_PROFILE);
  return fetchLiveQuotes(tickers);
}
