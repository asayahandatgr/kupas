"use client";

import { useState } from "react";

/** Menyalin link hasil backtest. Kalau clipboard diblokir browser, link ditampilkan untuk disalin manual. */
export function ShareButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      setTimeout(() => setState("idle"), 3000);
    } catch {
      setState("manual");
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-primary" onClick={copy}>
        Bagikan
      </button>
      <p className="mt-2 min-h-5 text-sm" aria-live="polite">
        {state === "copied" && "Link disalin. Tempel di chat atau media sosial."}
      </p>
      {state === "manual" && (
        <div className="mt-1">
          <label htmlFor="share-url" className="label">
            Salin link ini
          </label>
          <input id="share-url" readOnly value={url} className="field" onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}
