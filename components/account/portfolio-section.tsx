"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { Change } from "@/components/stock/change";
import { formatNumber, formatPct, formatRupiah } from "@/lib/format";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "./auth-provider";
import { fetchSnapshots, friendlyDbError, type Snap, type StockInfo } from "./use-stocks";

type Holding = { id: string; ticker: string; lots: number; avg_price: number };

export function PortfolioSection({ index }: { index: Map<string, StockInfo> | null }) {
  const id = useId();
  const { user } = useAuth();
  const [rows, setRows] = useState<Holding[] | null>(null);
  const [snaps, setSnaps] = useState<Map<string, Snap>>(new Map());
  const [editing, setEditing] = useState<Holding | null>(null);
  const [ticker, setTicker] = useState("");
  const [lots, setLots] = useState("");
  const [avg, setAvg] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await browserClient().from("holdings").select("id, ticker, lots, avg_price").order("ticker");
    if (err) return setError("Portofolio gagal dimuat. Coba muat ulang halaman.");
    const list = (data ?? []).map((r) => ({ ...r, avg_price: Number(r.avg_price) })) as Holding[];
    setRows(list);
    setSnaps(await fetchSnapshots(list.map((h) => h.ticker)).catch(() => new Map()));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat data saat bagian ini tampil
    void load();
  }, [load]);

  function startEdit(h: Holding) {
    setEditing(h);
    setTicker(h.ticker);
    setLots(String(h.lots));
    setAvg(String(h.avg_price));
    setError(null);
  }

  function reset() {
    setEditing(null);
    setTicker("");
    setLots("");
    setAvg("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const t = ticker.trim().toUpperCase();
    const l = Number(lots);
    const a = Number(avg.replace(/\./g, "").replace(",", "."));
    if (!index?.has(t)) return setError("Kode saham tidak dikenal. Contoh: BBCA.");
    if (!Number.isInteger(l) || l <= 0) return setError("Jumlah lot harus bilangan bulat lebih dari 0.");
    if (!Number.isFinite(a) || a <= 0) return setError("Harga rata-rata harus lebih dari 0.");
    const supabase = browserClient();
    const { error: err } = editing
      ? await supabase.from("holdings").update({ lots: l, avg_price: a }).eq("id", editing.id)
      : await supabase.from("holdings").insert({ user_id: user!.id, ticker: t, lots: l, avg_price: a });
    if (err) {
      return setError(
        err.code === "23505" ? `${t} sudah ada di portofolio. Pilih "Ubah" di barisnya.` : friendlyDbError(err),
      );
    }
    reset();
    void load();
  }

  async function remove(h: Holding) {
    const { error: err } = await browserClient().from("holdings").delete().eq("id", h.id);
    if (err) return setError("Gagal menghapus. Coba lagi.");
    void load();
  }

  const computed = (rows ?? []).map((h) => {
    const s = snaps.get(h.ticker);
    const cost = h.lots * 100 * h.avg_price;
    const value = s ? h.lots * 100 * s.close : null;
    return { h, s, cost, value, pl: value === null ? null : value - cost };
  });
  const totalCost = computed.reduce((a, c) => a + c.cost, 0);
  const totalValue = computed.reduce((a, c) => a + (c.value ?? c.cost), 0);
  const bySector = new Map<string, number>();
  for (const c of computed) {
    const sector = index?.get(c.h.ticker)?.sector ?? "Lainnya";
    bySector.set(sector, (bySector.get(sector) ?? 0) + (c.value ?? c.cost));
  }

  return (
    <div>
      <form onSubmit={save} noValidate className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor={`${id}-t`} className="label">Kode saham</label>
          <input id={`${id}-t`} className="field uppercase" list={`${id}-list`} value={ticker} disabled={!!editing}
            onChange={(e) => setTicker(e.target.value)} placeholder="BBCA" autoComplete="off" />
          <datalist id={`${id}-list`}>
            {[...(index?.values() ?? [])].slice(0, 1000).map((s) => (
              <option key={s.ticker} value={s.ticker}>{s.name}</option>
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor={`${id}-l`} className="label">Jumlah lot</label>
          <input id={`${id}-l`} className="field num" inputMode="numeric" value={lots} onChange={(e) => setLots(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${id}-a`} className="label">Harga rata-rata (Rp)</label>
          <input id={`${id}-a`} className="field num" inputMode="decimal" value={avg} onChange={(e) => setAvg(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary">{editing ? "Simpan perubahan" : "Tambah"}</button>
          {editing && <button type="button" className="btn btn-secondary" onClick={reset}>Batal</button>}
        </div>
      </form>
      {error && <p role="alert" className="mt-3 font-semibold down">{error}</p>}

      {!rows ? (
        <p role="status" className="mt-6 text-ink-soft">Memuat portofolio…</p>
      ) : rows.length === 0 ? (
        <p className="mt-6 text-ink-soft">Belum ada saham di portofolio. Isi form di atas untuk mencatat saham yang kamu punya.</p>
      ) : (
        <>
          <dl className="mt-6 grid gap-x-6 sm:grid-cols-3">
            <div className="border-b border-rule py-3">
              <dt className="text-sm text-ink-soft">Nilai pasar</dt>
              <dd className="num text-xl font-semibold"><span className="stabilo">{formatRupiah(totalValue)}</span></dd>
            </div>
            <div className="border-b border-rule py-3">
              <dt className="text-sm text-ink-soft">Modal</dt>
              <dd className="num text-xl font-semibold">{formatRupiah(totalCost)}</dd>
            </div>
            <div className="border-b border-rule py-3">
              <dt className="text-sm text-ink-soft">Untung/rugi belum terealisasi</dt>
              <dd className="text-xl font-semibold">
                <span className={`num ${totalValue >= totalCost ? "up" : "down"}`}>
                  {totalValue >= totalCost ? "+" : "-"}{formatRupiah(Math.abs(totalValue - totalCost))}
                </span>
                <span className="block text-base">
                  <Change value={totalCost ? (totalValue / totalCost - 1) * 100 : null} decimals={1} />
                </span>
              </dd>
            </div>
          </dl>

          <div className="relative mt-4 overflow-x-auto border-t-2 border-ink">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <caption className="sr-only">Saham di portofolio</caption>
              <thead>
                <tr className="border-b border-ink">
                  <th scope="col" className="px-2 py-2">Saham</th>
                  <th scope="col" className="px-2 py-2 text-right">Lot</th>
                  <th scope="col" className="px-2 py-2 text-right">Rata-rata</th>
                  <th scope="col" className="px-2 py-2 text-right">Terakhir</th>
                  <th scope="col" className="px-2 py-2 text-right">Nilai</th>
                  <th scope="col" className="px-2 py-2 text-right">Untung/rugi</th>
                  <th scope="col" className="px-2 py-2"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {computed.map(({ h, s, value, pl, cost }) => (
                  <tr key={h.id} className="border-b border-rule">
                    <td className="px-2 py-2">
                      <Link href={`/saham/${h.ticker}`} className="font-semibold hover:underline">{h.ticker}</Link>
                    </td>
                    <td className="num px-2 py-2 text-right">{formatNumber(h.lots)}</td>
                    <td className="num px-2 py-2 text-right">{formatRupiah(h.avg_price)}</td>
                    <td className="num px-2 py-2 text-right">{formatRupiah(s?.close)}</td>
                    <td className="num px-2 py-2 text-right">{formatRupiah(value)}</td>
                    <td className="px-2 py-2 text-right">
                      {pl === null ? "–" : (
                        <>
                          <span className={`num ${pl >= 0 ? "up" : "down"}`}>{pl >= 0 ? "+" : "-"}{formatRupiah(Math.abs(pl))}</span>
                          <span className="block"><Change value={(pl / cost) * 100} decimals={1} /></span>
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-right">
                      <button type="button" className="link min-h-11 px-1" onClick={() => startEdit(h)} aria-label={`Ubah ${h.ticker}`}>Ubah</button>{" "}
                      <button type="button" className="link min-h-11 px-1" onClick={() => remove(h)} aria-label={`Hapus ${h.ticker}`}>Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6">
            <p className="font-semibold">Alokasi per sektor</p>
            <ul className="mt-2 space-y-1.5">
              {[...bySector.entries()].sort((a, b) => b[1] - a[1]).map(([sector, v]) => {
                const pct = (v / totalValue) * 100;
                return (
                  <li key={sector} className="grid grid-cols-[minmax(0,10rem)_1fr_3.5rem] items-center gap-2 text-sm">
                    <span className="truncate">{sector}</span>
                    <span className="h-3 bg-rule/50" aria-hidden="true"><span className="block h-3 bg-ink" style={{ width: `${pct}%` }} /></span>
                    <span className="num text-right">{formatPct(pct, 0)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-ink-soft">Dihitung dari harga penutupan terakhir. Biaya broker dan dividen tidak dihitung.</p>
          </div>
        </>
      )}
    </div>
  );
}
