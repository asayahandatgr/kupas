import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";
import { isTriggered, type DayBar } from "@/lib/alert-rule";
import { formatRupiah } from "@/lib/format";

type OpenAlert = { id: string; user_id: string; ticker: string; direction: "above" | "below"; price: number; created_at: string };

function pushConfigured() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@kupas.invalid", pub, priv);
  return true;
}

/** Periksa notifikasi untuk saham yang baru diperbarui. Dipanggil oleh cron setelah harga penutupan masuk. */
export async function checkAlerts(client: SupabaseClient, tickers: string[]) {
  if (tickers.length === 0) return { triggered: 0, pushed: 0 };
  const { data: alerts, error } = await client
    .from("price_alerts")
    .select("id, user_id, ticker, direction, price, created_at")
    .is("triggered_at", null)
    .in("ticker", tickers);
  if (error) throw new Error(error.message);
  if (!alerts?.length) return { triggered: 0, pushed: 0 };

  const alertTickers = [...new Set(alerts.map((a) => a.ticker as string))];
  const { data: snaps } = await client.from("stock_snapshots").select("ticker, date").in("ticker", alertTickers);
  const bars = new Map<string, DayBar>();
  for (const s of snaps ?? []) {
    const { data: bar } = await client
      .from("daily_prices")
      .select("ticker, date, high, low, close")
      .eq("ticker", s.ticker)
      .eq("date", s.date)
      .maybeSingle();
    if (bar) bars.set(bar.ticker, { ...bar, high: Number(bar.high), low: Number(bar.low), close: Number(bar.close) } as DayBar);
  }

  const hits = (alerts as OpenAlert[]).filter((a) => {
    const bar = bars.get(a.ticker);
    return bar && isTriggered({ ...a, price: Number(a.price) }, bar);
  });
  if (hits.length === 0) return { triggered: 0, pushed: 0 };

  const now = new Date().toISOString();
  for (const a of hits) {
    await client.from("price_alerts").update({ triggered_at: now, triggered_price: bars.get(a.ticker)!.close }).eq("id", a.id);
  }

  let pushed = 0;
  if (pushConfigured()) {
    const userIds = [...new Set(hits.map((a) => a.user_id))];
    const { data: subs } = await client.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", userIds);
    for (const a of hits) {
      const bar = bars.get(a.ticker)!;
      const payload = JSON.stringify({
        title: `${a.ticker} ${a.direction === "above" ? "naik ke" : "turun ke"} ${formatRupiah(Number(a.price))}`,
        body: `Harga penutupan ${formatRupiah(bar.close)} (tertinggi ${formatRupiah(bar.high)}, terendah ${formatRupiah(bar.low)}).`,
        url: `/saham/${a.ticker}`,
        tag: `kupas-${a.id}`,
      });
      for (const s of (subs ?? []).filter((x) => x.user_id === a.user_id)) {
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86_400 });
          pushed++;
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await client.from("push_subscriptions").delete().eq("id", s.id);
        }
      }
    }
  }
  return { triggered: hits.length, pushed };
}
