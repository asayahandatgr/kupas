"use client";

import { useEffect, useState } from "react";
import { inTradingWindow, LIVE_POLL_MS, type LiveQuote, type LiveResponse } from "@/lib/live";

const IDLE_CHECK_MS = 5 * 60_000;

export type LiveState = { quotes: Map<string, LiveQuote>; status: "idle" | "ok" | "error" };

/**
 * Ambil harga sementara sekali saat halaman dibuka, lalu setiap 60 detik selama jam bursa.
 * Di luar jam bursa hanya mengecek jam setiap 5 menit tanpa memanggil server.
 * Tab yang tidak terlihat tidak memanggil server.
 */
export function useLiveQuotes(url: string): LiveState {
  const [state, setState] = useState<LiveState>({ quotes: new Map(), status: "idle" });

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const now = () => Math.floor(Date.now() / 1000);

    async function load() {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as LiveResponse;
        if (!cancelled) setState({ quotes: new Map(body.quotes.map((q) => [q.ticker, q])), status: "ok" });
      } catch {
        if (!cancelled) setState((s) => ({ ...s, status: "error" }));
      }
    }

    function schedule() {
      if (cancelled) return;
      const open = inTradingWindow(now());
      timer = setTimeout(async () => {
        if (!document.hidden && inTradingWindow(now())) await load();
        schedule();
      }, open ? LIVE_POLL_MS : IDLE_CHECK_MS);
    }

    function onVisible() {
      if (!document.hidden && inTradingWindow(now())) {
        if (timer) clearTimeout(timer);
        void load().then(schedule);
      }
    }

    void load().then(schedule);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url]);

  return state;
}
