/** Isi atau perbarui data fundamental semua saham. Jalankan: npm run fundamentals */
import { updateFundamentals } from "@/lib/data/fundamentals";
import { listStocks } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

async function main() {
  const client = createAdminClient();
  const tickers = (await listStocks(client)).map((s) => s.ticker);
  console.log(`Mengambil fundamental ${tickers.length} saham…`);
  const started = Date.now();
  const { updated, failed } = await updateFundamentals(client, tickers, { log: (m) => console.log(m) });
  console.log(`Selesai dalam ${Math.round((Date.now() - started) / 1000)} detik: ${updated} berhasil, ${failed.length} gagal.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
