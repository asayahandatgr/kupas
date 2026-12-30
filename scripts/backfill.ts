/**
 * Isi tabel `stocks` dari data/stocks.json (semua saham BEI) dan data/lq45.json (anggota LQ45),
 * lalu ambil data harga penuh: 10 tahun untuk LQ45, 5 tahun untuk saham lain.
 *
 * Jalankan: npm run backfill              (semua saham)
 *           npm run backfill -- --missing (hanya saham yang belum punya data, misalnya saham baru IPO)
 *           npm run backfill -- BBCA TLKM (saham tertentu)
 */
import { readFile } from "node:fs/promises";
import { fullRangeFor, updateTicker, type StockRef } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

type StockSeed = {
  source: string;
  fetchedAt: string;
  stocks: { ticker: string; name: string; sector: string; subSector: string | null; board: string | null; listingDate: string | null }[];
};
type Lq45Seed = { period: string; stocks: { ticker: string }[] };

const CONCURRENCY = 3;
const DELAY_MS = 300; // jeda per pekerja supaya tidak membebani Yahoo

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(new URL(path, import.meta.url), "utf8")) as T;
}

async function main() {
  const [all, lq45] = await Promise.all([
    readJson<StockSeed>("../data/stocks.json"),
    readJson<Lq45Seed>("../data/lq45.json"),
  ]);
  const client = createAdminClient();
  const lqSet = new Set(lq45.stocks.map((s) => s.ticker));
  const listed = all.stocks.map((s) => s.ticker);
  const now = new Date().toISOString();

  for (let i = 0; i < all.stocks.length; i += 500) {
    const { error } = await client.from("stocks").upsert(
      all.stocks.slice(i, i + 500).map((s) => ({
        ticker: s.ticker,
        name: s.name,
        sector: s.sector,
        sub_sector: s.subSector,
        board: s.board,
        listing_date: s.listingDate,
        is_lq45: lqSet.has(s.ticker),
        is_listed: true,
        updated_at: now,
      })),
      { onConflict: "ticker" },
    );
    if (error) throw error;
  }

  const { data: delisted, error: delistError } = await client
    .from("stocks")
    .update({ is_listed: false, is_lq45: false, updated_at: now })
    .not("ticker", "in", `(${listed.join(",")})`)
    .eq("is_listed", true)
    .select("ticker");
  if (delistError) throw delistError;
  console.log(`Daftar BEI per ${all.fetchedAt}: ${listed.length} saham, LQ45 ${lq45.period}: ${lqSet.size} saham.`);
  if (delisted?.length) console.log(`Tidak lagi tercatat: ${delisted.map((d) => d.ticker).join(", ")}`);

  const args = process.argv.slice(2);
  // `npm run backfill --missing` (tanpa `--`) membuat npm menelan flag-nya dan mengisi npm_config_missing.
  const missingOnly = args.includes("--missing") || process.env.npm_config_missing === "true";
  let targets: StockRef[] = listed.map((t) => ({ ticker: t, isLq45: lqSet.has(t) }));
  if (missingOnly) {
    const { data, error } = await client.from("stocks").select("ticker").eq("is_listed", true).is("first_date", null);
    if (error) throw error;
    const missing = new Set((data ?? []).map((r) => r.ticker as string));
    targets = targets.filter((t) => missing.has(t.ticker));
  } else {
    const only = new Set(args.filter((a) => !a.startsWith("--")).map((t) => t.toUpperCase()));
    if (only.size) targets = targets.filter((t) => only.has(t.ticker));
  }

  console.log(`Mengambil data untuk ${targets.length} saham…`);
  const failed: string[] = [];
  const unavailable: string[] = [];
  let done = 0;
  let next = 0;
  const started = Date.now();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < targets.length) {
        const s = targets[next++];
        try {
          const outcome = await updateTicker(client, s, fullRangeFor(s.isLq45));
          done++;
          if (done % 50 === 0 || targets.length < 50) {
            console.log(`${done}/${targets.length} (${Math.round((Date.now() - started) / 1000)} detik) ${s.ticker}: ${outcome.rows} baris`);
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          // 404 atau respons kosong berarti Yahoo memang tidak punya saham ini. Mengulang tidak akan membantu.
          if (/HTTP 404|tidak mengembalikan data/.test(message)) unavailable.push(s.ticker);
          else {
            failed.push(s.ticker);
            console.error(`${s.ticker}: GAGAL ${message}`);
          }
        }
        await new Promise((r) => setTimeout(r, DELAY_MS));
      }
    }),
  );

  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `Selesai dalam ${seconds} detik: ${done} berhasil, ${unavailable.length} tidak tersedia di Yahoo, ${failed.length} gagal.`,
  );
  if (unavailable.length) {
    console.log(
      `Tidak tersedia di Yahoo (biasanya disuspensi, baru tercatat, atau akan delisting): ${unavailable.sort().join(" ")}`,
    );
    console.log("Saham ini tidak ditampilkan di daftar. Tidak perlu dijalankan ulang.");
  }
  if (failed.length) {
    console.error(`Gagal karena error lain: ${failed.sort().join(" ")}`);
    console.error(`Jalankan ulang yang gagal: npm run backfill -- ${failed.join(" ")}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
