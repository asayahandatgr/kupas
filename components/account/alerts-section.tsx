"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { formatDate, formatRupiah } from "@/lib/format";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "./auth-provider";
import { fetchSnapshots, friendlyDbError, type Snap, type StockInfo } from "./use-stocks";

type Alert = {
  id: string;
  ticker: string;
  direction: "above" | "below";
  price: number;
  created_at: string;
  triggered_at: string | null;
  triggered_price: number | null;
};

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function AlertsSection({ index, initialTicker }: { index: Map<string, StockInfo> | null; initialTicker?: string }) {
  const id = useId();
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [snaps, setSnaps] = useState<Map<string, Snap>>(new Map());
  const [ticker, setTicker] = useState(initialTicker ?? "");
  const [direction, setDirection] = useState<"above" | "below">("above");
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [push, setPush] = useState<"unsupported" | "off" | "on" | "denied" | "busy">("off");

  const load = useCallback(async () => {
    const { data, error: err } = await browserClient()
      .from("price_alerts")
      .select("id, ticker, direction, price, created_at, triggered_at, triggered_price")
      .order("created_at", { ascending: false });
    if (err) return setError("Notifikasi gagal dimuat. Coba muat ulang halaman.");
    const list = (data ?? []).map((a) => ({ ...a, price: Number(a.price) })) as Alert[];
    setAlerts(list);
    setSnaps(await fetchSnapshots([...new Set(list.map((a) => a.ticker))]).catch(() => new Map()));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat data saat bagian ini tampil
    void load();
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !VAPID) {
      setPush("unsupported");
      return;
    }
    if (Notification.permission === "denied") return setPush("denied");
    navigator.serviceWorker.getRegistration("/sw.js").then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      setPush(sub ? "on" : "off");
    });
  }, [load]);

  async function enablePush() {
    setPush("busy");
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setPush(permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID) }));
      const json = sub.toJSON();
      const { error: err } = await browserClient()
        .from("push_subscriptions")
        .upsert(
          { user_id: user!.id, endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth },
          { onConflict: "endpoint" },
        );
      if (err) throw err;
      setPush("on");
    } catch {
      setPush("off");
      setError("Notifikasi browser gagal diaktifkan. Coba browser lain, atau pasang Kupas ke layar utama di iPhone.");
    }
  }

  async function disablePush() {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await browserClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setPush("off");
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const t = ticker.trim().toUpperCase();
    const p = Number(price.replace(/\./g, "").replace(",", "."));
    if (!index?.has(t)) return setError("Kode saham tidak dikenal. Contoh: BBCA.");
    if (!Number.isFinite(p) || p <= 0) return setError("Isi harga lebih dari 0.");
    const { error: err } = await browserClient().from("price_alerts").insert({ user_id: user!.id, ticker: t, direction, price: p });
    if (err) return setError(friendlyDbError(err));
    setPrice("");
    void load();
  }

  async function remove(a: Alert) {
    const { error: err } = await browserClient().from("price_alerts").delete().eq("id", a.id);
    if (err) return setError("Gagal menghapus. Coba lagi.");
    void load();
  }

  const open = (alerts ?? []).filter((a) => !a.triggered_at);
  const done = (alerts ?? []).filter((a) => a.triggered_at);

  return (
    <div>
      <p className="text-sm text-ink-soft">
        Kupas memeriksa notifikasi setiap hari bursa setelah harga penutupan masuk (sekitar 17.00–18.00 WIB). Notifikasi
        terpicu kalau harga tertinggi atau terendah hari itu menyentuh harga yang kamu pasang.
      </p>

      <div className="mt-4 border-y border-rule py-3">
        {push === "on" && (
          <p className="text-sm">
            <span className="font-semibold">Notifikasi browser aktif di perangkat ini.</span>{" "}
            <button type="button" className="link min-h-11" onClick={disablePush}>Matikan</button>
          </p>
        )}
        {(push === "off" || push === "busy") && (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-secondary" onClick={enablePush} disabled={push === "busy"}>
              {push === "busy" ? "Mengaktifkan…" : "Aktifkan notifikasi browser"}
            </button>
            <p className="text-sm text-ink-soft">Tanpa ini, notifikasi yang terpicu hanya terlihat di halaman ini.</p>
          </div>
        )}
        {push === "denied" && <p className="text-sm">Notifikasi diblokir di pengaturan browser. Izinkan notifikasi untuk situs ini, lalu muat ulang.</p>}
        {push === "unsupported" && <p className="text-sm text-ink-soft">Browser ini tidak mendukung notifikasi push. Notifikasi yang terpicu tetap tercatat di halaman ini.</p>}
      </div>

      <form onSubmit={add} noValidate className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor={`${id}-t`} className="label">Kode saham</label>
          <input id={`${id}-t`} className="field uppercase" list={`${id}-list`} value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="BBCA" autoComplete="off" />
          <datalist id={`${id}-list`}>
            {[...(index?.values() ?? [])].map((s) => <option key={s.ticker} value={s.ticker}>{s.name}</option>)}
          </datalist>
        </div>
        <div>
          <label htmlFor={`${id}-d`} className="label">Kabari saat harga</label>
          <select id={`${id}-d`} className="field" value={direction} onChange={(e) => setDirection(e.target.value as "above" | "below")}>
            <option value="above">naik ke atau di atas</option>
            <option value="below">turun ke atau di bawah</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-p`} className="label">Harga (Rp)</label>
          <input id={`${id}-p`} className="field num" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary">Pasang</button>
      </form>
      {error && <p role="alert" className="mt-3 font-semibold down">{error}</p>}

      {!alerts ? (
        <p role="status" className="mt-6 text-ink-soft">Memuat notifikasi…</p>
      ) : alerts.length === 0 ? (
        <p className="mt-6 text-ink-soft">Belum ada notifikasi harga.</p>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <AlertList title="Menunggu" items={open} snaps={snaps} onRemove={remove} />
          <AlertList title="Sudah terpicu" items={done} snaps={snaps} onRemove={remove} />
        </div>
      )}
    </div>
  );
}

function AlertList({ title, items, snaps, onRemove }: { title: string; items: Alert[]; snaps: Map<string, Snap>; onRemove: (a: Alert) => void }) {
  return (
    <div>
      <p className="font-semibold">{title} ({items.length})</p>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-ink-soft">Tidak ada.</p>
      ) : (
        <ul className="mt-2 divide-y divide-rule border-y border-rule">
          {items.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div>
                <Link href={`/saham/${a.ticker}`} className="font-semibold hover:underline">{a.ticker}</Link>{" "}
                {a.direction === "above" ? "naik ke" : "turun ke"} <span className="num font-semibold">{formatRupiah(a.price)}</span>
                <span className="block text-xs text-ink-soft">
                  {a.triggered_at
                    ? `Terpicu ${formatDate(a.triggered_at.slice(0, 10), true)} di ${formatRupiah(a.triggered_price)}`
                    : `Penutupan terakhir ${formatRupiah(snaps.get(a.ticker)?.close)}`}
                </span>
              </div>
              <button type="button" className="link min-h-11" onClick={() => onRemove(a)} aria-label={`Hapus notifikasi ${a.ticker}`}>Hapus</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
