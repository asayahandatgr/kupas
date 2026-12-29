"use client";

import { createContext, useContext } from "react";
import type { LiveQuote } from "@/lib/live";
import { useLiveQuotes } from "./use-live-quotes";

type Ctx = { quote: LiveQuote | null; status: "idle" | "ok" | "error" };
const LiveQuoteContext = createContext<Ctx>({ quote: null, status: "idle" });

/** Menyediakan harga sementara satu saham untuk header harga dan grafik di halaman detail. */
export function LiveQuoteProvider({ ticker, children }: { ticker: string; children: React.ReactNode }) {
  const { quotes, status } = useLiveQuotes(`/api/live/${ticker}`);
  return (
    <LiveQuoteContext.Provider value={{ quote: quotes.get(ticker) ?? null, status }}>{children}</LiveQuoteContext.Provider>
  );
}

export function useLiveQuote(): Ctx {
  return useContext(LiveQuoteContext);
}
