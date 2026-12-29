/**
 * Isi tabel `stocks` dari data/lq45.json, lalu ambil data 10 tahun untuk setiap saham.
 * Jalankan: npm run backfill            (semua saham)
 *           npm run backfill -- BBCA    (saham tertentu)
 */
import { readFile } from "node:fs/promises";
import { updateTicker, FULL_RANGE } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

type Seed = { period: string; stocks: { ticker: string; name: string; sector: string }[] };

async function main() {
  const seed = JSON.parse(await readFile(new URL("../data/lq45.json", import.meta.url), "utf8")) as Seed;
  const client = createAdminClient();
  const current = seed.stocks.map((s) => s.ticker);

  const { error: upsertError } = await client.from("stocks").upsert(
    seed.stocks.map((s) => ({ ...s, is_lq45: true, updated_at: new Date().toISOString() })),
    { onConflict: "ticker" },
  );
  if (upsertError) throw upsertError;

  const { data: dropped, error: dropError } = await client
    .from("stocks")
    .update({ is_lq45: false, updated_at: new Date().toISOString() })
    .not("ticker", "in", `(${current.join(",")})`)
    .eq("is_lq45", true)
    .select("ticker");
  if (dropError) throw dropError;
  console.log(`LQ45 ${seed.period}: ${current.length} saham.`);
  if (dropped?.length) console.log(`Keluar dari LQ45: ${dropped.map((d) => d.ticker).join(", ")}`);

  const only = process.argv.slice(2).map((t) => t.toUpperCase());
  const targets = only.length ? only : current;
  const failed: string[] = [];

  for (const ticker of targets) {
    try {
      const outcome = await updateTicker(client, ticker, FULL_RANGE);
      console.log(`${ticker}: ${outcome.rows} baris`);
    } catch (err) {
      failed.push(ticker);
      console.error(`${ticker}: GAGAL ${err instanceof Error ? err.message : err}`);
    }
    await new Promise((r) => setTimeout(r, 500)); // jangan membebani Yahoo
  }

  if (failed.length) {
    console.error(`Gagal: ${failed.join(", ")}. Jalankan ulang: npm run backfill -- ${failed.join(" ")}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
