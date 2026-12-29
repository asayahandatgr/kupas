"use client";

import { useRef, useState } from "react";
import { AI_CLOSING, STREAM_ERROR_MARKER } from "@/lib/copy";
import { formatDate } from "@/lib/format";

type Status = "idle" | "loading" | "streaming" | "done" | "error";

type Props = { ticker: string; dataDate: string; cached: string | null };

/**
 * Panel "Jelaskan saham ini". Kalau penjelasan sudah ada di cache, server mengirimnya langsung.
 * Kalau belum, pengunjung bisa membuatnya; hasilnya disimpan untuk pengunjung berikutnya.
 */
export function AiExplainPanel({ ticker, dataDate, cached }: Props) {
  const [text, setText] = useState(cached ?? "");
  const [status, setStatus] = useState<Status>(cached ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function generate() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("loading");
    setError(null);
    setText("");

    try {
      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Penjelasan AI sedang tidak tersedia. Coba lagi beberapa saat lagi.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      setStatus("streaming");
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        if (acc.includes(STREAM_ERROR_MARKER)) {
          throw new Error("Penjelasan terputus di tengah jalan. Coba buat ulang.");
        }
        setText(acc);
      }
      setStatus("done");
    } catch (err) {
      if (controller.signal.aborted) return;
      setText("");
      setStatus("error");
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    }
  }

  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  return (
    <section aria-labelledby="ai-heading" className="border-t-2 border-ink pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ai-heading" className="text-2xl">
          Jelaskan saham ini
        </h2>
        <p className="text-sm text-ink-soft">
          Berdasarkan data {formatDate(dataDate)}, ditulis AI dari angka yang dihitung Kupas.
        </p>
      </div>

      {status === "idle" && (
        <div className="mt-4">
          <p className="max-w-prose text-ink-soft">
            Belum ada penjelasan untuk {ticker} di tanggal data ini. Penjelasan dibuat sekali, lalu disimpan untuk
            semua pengunjung.
          </p>
          <button type="button" className="btn btn-primary mt-4" onClick={generate}>
            Buat penjelasan {ticker}
          </button>
        </div>
      )}

      {status === "loading" && (
        <p role="status" className="mt-4 text-ink-soft">
          Menyiapkan angka {ticker} untuk dijelaskan…
        </p>
      )}

      {(status === "streaming" || status === "done") && (
        <div className="mt-4 max-w-prose font-serif text-[1.125rem] leading-relaxed" aria-live="polite" aria-busy={status === "streaming"}>
          {paragraphs.map((p, i) =>
            p === AI_CLOSING ? (
              <p key={i} className="mt-4 font-sans text-sm font-semibold">
                {p}
              </p>
            ) : (
              <p key={i} className={i > 0 ? "mt-4" : undefined}>
                {p}
              </p>
            ),
          )}
          {status === "streaming" && <p className="mt-3 font-sans text-sm text-ink-soft">Sedang menulis…</p>}
        </div>
      )}

      {status === "error" && (
        <div role="alert" className="mt-4 max-w-prose border-l-0">
          <p className="font-semibold">{error}</p>
          <p className="mt-1 text-sm text-ink-soft">Grafik dan statistik di atas tetap bisa dipakai.</p>
          <button type="button" className="btn btn-secondary mt-3" onClick={generate}>
            Coba lagi
          </button>
        </div>
      )}
    </section>
  );
}
