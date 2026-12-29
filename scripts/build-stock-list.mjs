/**
 * Ubah hasil unduhan daftar saham BEI menjadi data/stocks.json.
 *
 * Situs BEI dilindungi Cloudflare, jadi dua file JSON di bawah diunduh lewat browser:
 *   1. Buka https://www.idx.co.id/id/data-pasar/data-saham/daftar-saham/
 *   2. Simpan respons /primary/StockData/GetSecuritiesStock?start=0&length=9999&language=id-id  -> idx-stocks.json
 *   3. Simpan respons /primary/ListedCompany/GetCompanyProfiles?emitenType=s&start=0&length=9999 -> idx-profiles.json
 * Lalu jalankan: node scripts/build-stock-list.mjs <folder-berisi-dua-file>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? ".";
const stocks = JSON.parse(readFileSync(join(dir, "idx-stocks.json"), "utf8")).data;
const profiles = new Map(
  JSON.parse(readFileSync(join(dir, "idx-profiles.json"), "utf8")).data.map((p) => [p.KodeEmiten.trim(), p]),
);

const SECTORS = new Set([
  "Energi",
  "Barang Baku",
  "Perindustrian",
  "Barang Konsumen Primer",
  "Barang Konsumen Non-Primer",
  "Kesehatan",
  "Keuangan",
  "Properti & Real Estat",
  "Teknologi",
  "Infrastruktur",
  "Transportasi & Logistik",
]);

// Koreksi data BEI yang kolom sektornya kosong atau salah isi.
const FIXES = {
  ARCI: { sector: "Barang Baku", subSector: "Logam & Mineral" },
  BWPT: { sector: "Barang Konsumen Primer", subSector: "Makanan & Minuman" },
};

const cleanName = (name) =>
  name
    .replace(/^PT\.?\s+/i, "")
    .replace(/,?\s*Tbk\.?\s*$/i, "")
    .replace(/\s*\(Pers[a-z]*\)?/gi, " ") // "(Persero)", kadang terpotong di data BEI
    .replace(/\s+/g, " ")
    .trim();

const out = [];
const problems = [];
for (const s of stocks) {
  const ticker = s.Code.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(ticker)) {
    problems.push(`${ticker}: kode bukan 4 huruf, dilewati`);
    continue;
  }
  const p = profiles.get(ticker);
  const fix = FIXES[ticker];
  const sector = fix?.sector ?? p?.Sektor?.trim();
  if (!SECTORS.has(sector)) {
    problems.push(`${ticker}: sektor "${sector}" tidak dikenal`);
    continue;
  }
  out.push({
    ticker,
    name: cleanName(s.Name),
    sector,
    subSector: fix?.subSector ?? p?.SubSektor?.trim() ?? null,
    board: s.ListingBoard?.trim() || p?.PapanPencatatan?.trim() || null,
    listingDate: s.ListingDate ? s.ListingDate.slice(0, 10) : null,
  });
}

out.sort((a, b) => a.ticker.localeCompare(b.ticker));
writeFileSync(
  new URL("../data/stocks.json", import.meta.url),
  `${JSON.stringify(
    {
      source: "Daftar saham dan profil perusahaan tercatat, situs Bursa Efek Indonesia (idx.co.id)",
      fetchedAt: new Date().toISOString().slice(0, 10),
      stocks: out,
    },
    null,
    1,
  )}\n`,
);
console.log(`${out.length} saham ditulis ke data/stocks.json`);
if (problems.length) console.log(problems.join("\n"));
