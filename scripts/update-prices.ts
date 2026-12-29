/**
 * Cadangan cron: jalankan pembaruan harian dari laptop atau GitHub Actions
 * kalau Yahoo memblokir IP Vercel. Jalankan: npm run update-prices
 */
import { updateAllPrices } from "@/lib/data/update-prices";
import { createAdminClient } from "@/lib/supabase/admin";

async function main() {
  const report = await updateAllPrices(createAdminClient(), { log: (m) => console.log(m) });
  console.log(`Berhasil ${report.updated.length}, gagal ${report.failed.length}.`);
  if (report.failed.length) process.exitCode = 1;

  // Minta website menyegarkan cache kalau URL dan rahasia cron tersedia.
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.CRON_SECRET;
  if (site && secret && process.env.REVALIDATE_AFTER_UPDATE === "1") {
    const res = await fetch(`${site}/api/cron/daily-prices?revalidateOnly=1`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
    console.log(`Revalidasi cache website: HTTP ${res.status}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
