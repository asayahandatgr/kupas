"use client";

import { useId, useState } from "react";
import { useLiveQuote } from "@/components/live/live-quote-context";
import type { Bar } from "@/lib/backtest/types";
import { formatNumber, formatPct, formatRupiah } from "@/lib/format";
import { isLiveNewer } from "@/lib/live";
import { computePlan, HOLD_DAYS, moveFrequency, onTick, tickSize } from "@/lib/trade-plan";

type Props = { ticker: string; bars: Bar[]; close: number; closeDate: string };

/** Rupiah: titik dianggap pemisah ribuan ("5.975" = 5975). */
const parse = (v: string) => {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

/** Persen: koma atau titik dianggap desimal ("1,5" = "1.5" = 1,5%). */
const parsePct = (v: string) => {
  const n = Number(v.replace(",", "."));
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

/**
 * Kalkulator rencana trading. Harga beli, batas rugi, dan target diisi sendiri oleh pengguna.
 * Kupas tidak menyarankan angka apa pun; kalkulator hanya menghitung akibat dari angka tersebut.
 */
export function TradePlan({ ticker, bars, close, closeDate }: Props) {
  const id = useId();
  const { quote } = useLiveQuote();
  const livePrice = isLiveNewer(quote, closeDate) ? quote.price : null;

  const [entry, setEntry] = useState(String(close));
  const [stop, setStop] = useState("");
  const [target, setTarget] = useState("");
  const [capital, setCapital] = useState("10000000");
  const [riskPct, setRiskPct] = useState("2");

  const values = { entry: parse(entry), stop: parse(stop), target: parse(target), capital: parse(capital), riskPct: parsePct(riskPct) };
  const errors: Record<string, string> = {};
  if (values.entry === null || values.entry <= 0) errors.entry = "Isi harga beli lebih dari 0";
  if (values.stop !== null && values.entry !== null && values.stop >= values.entry)
    errors.stop = "Batas rugi harus di bawah harga beli";
  if (values.stop !== null && values.stop <= 0) errors.stop = "Batas rugi harus lebih dari 0";
  if (values.target !== null && values.entry !== null && values.target <= values.entry)
    errors.target = "Target harus di atas harga beli";
  if (values.capital === null || values.capital < 100_000) errors.capital = "Modal minimal Rp100.000";
  if (values.riskPct === null || values.riskPct <= 0 || values.riskPct > 100) errors.riskPct = "Isi 0,1 sampai 100";

  const tickNotes = (["entry", "stop", "target"] as const).flatMap((k) => {
    const v = values[k];
    return v !== null && v > 0 && !onTick(v) ? [`${k === "entry" ? "Harga beli" : k === "stop" ? "Batas rugi" : "Target"} ${formatRupiah(v)} bukan kelipatan fraksi harga BEI (kelipatan Rp${tickSize(v)} di rentang ini), jadi tidak bisa dipasang di broker.`] : [];
  });

  const valid = Object.keys(errors).length === 0;
  const plan = valid
    ? computePlan({
        entry: values.entry!,
        stop: values.stop,
        target: values.target,
        capital: values.capital!,
        riskPct: values.riskPct!,
        buyFeePct: 0.15,
        sellFeePct: 0.25,
      })
    : null;

  const downPct = plan?.stopDistancePct != null ? -plan.stopDistancePct : null;
  const upPct = plan?.targetDistancePct ?? null;
  // Murah (sekitar 5.000 perbandingan), jadi dihitung ulang setiap render tanpa memo.
  const freq = downPct !== null || upPct !== null ? moveFrequency(bars, downPct, upPct) : null;

  const field = (name: keyof typeof values, label: string, value: string, set: (v: string) => void, hint: string) => (
    <div>
      <label htmlFor={`${id}-${name}`} className="label">
        {label}
      </label>
      <input
        id={`${id}-${name}`}
        className="field num"
        inputMode="decimal"
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={`${id}-${name}-hint${errors[name] ? ` ${id}-${name}-err` : ""}`}
        autoComplete="off"
      />
      <p id={`${id}-${name}-hint`} className="mt-1 text-xs text-ink-soft">
        {hint}
      </p>
      {errors[name] && (
        <p id={`${id}-${name}-err`} className="mt-1 text-sm font-semibold down">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <div>
      <p className="text-sm text-ink-soft">
        Isi angka rencanamu sendiri. Kupas menghitung risikonya dan seberapa sering pergerakan sebesar itu terjadi di{" "}
        {ticker} dalam setahun terakhir.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {field(
          "entry",
          "Harga beli (Rp)",
          entry,
          setEntry,
          livePrice ? `Harga sementara: ${formatRupiah(livePrice)}` : `Penutupan terakhir: ${formatRupiah(close)}`,
        )}
        {field("stop", "Batas rugi (Rp)", stop, setStop, "Harga jual kalau rencana salah")}
        {field("target", "Target (Rp)", target, setTarget, "Harga jual kalau rencana berhasil")}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {field("capital", "Modal (Rp)", capital, setCapital, values.capital ? formatRupiah(values.capital) : "Contoh: 10000000")}
        {field("riskPct", "Rugi maksimal dari modal (%)", riskPct, setRiskPct, "Bagian modal yang siap hilang kalau batas rugi tersentuh")}
      </div>

      {tickNotes.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {tickNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      <div className="mt-6 border-t-2 border-ink pt-4" aria-live="polite">
        {!plan ? (
          <p className="text-ink-soft">Lengkapi isian yang ditandai untuk melihat hasil hitungan.</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-x-6">
              <Stat label="Jumlah lot" value={`${formatNumber(plan.lots)} lot`} note={`${formatNumber(plan.lots * 100)} lembar, ${formatRupiah(plan.buyCost)} termasuk biaya beli`} />
              <Stat
                label="Kalau batas rugi tersentuh"
                value={plan.lossAtStop !== null ? `-${formatRupiah(plan.lossAtStop)}` : "–"}
                note={plan.lossAtStopPct !== null ? `${formatPct(-plan.lossAtStopPct, 1)} dari dana yang dibelikan, termasuk biaya` : "Isi batas rugi"}
                tone="down"
              />
              <Stat
                label="Kalau target tercapai"
                value={plan.gainAtTarget !== null ? `+${formatRupiah(plan.gainAtTarget)}` : "–"}
                note={plan.gainAtTargetPct !== null ? `${formatPct(plan.gainAtTargetPct, 1, true)} setelah biaya` : "Isi target"}
                tone="up"
              />
              <Stat
                label="Untung dibanding rugi"
                value={plan.rewardRisk !== null ? `${formatNumber(plan.rewardRisk, 1)} : 1` : "–"}
                note={plan.rewardRisk !== null ? `Calon untung ${formatNumber(plan.rewardRisk, 1)} kali calon rugi` : "Isi batas rugi dan target"}
              />
            </dl>
            {plan.lots === 0 && (
              <p className="mt-3 text-sm font-semibold">Modal atau batas risiko belum cukup untuk membeli 1 lot.</p>
            )}
            {plan.lots > 0 && plan.limitedByCapital && values.stop !== null && (
              <p className="mt-3 text-sm text-ink-soft">Jumlah lot dibatasi modal, bukan batas rugi.</p>
            )}

            {freq && freq.days > 0 && (
              <div className="mt-5">
                <p className="font-semibold">Seberapa sering ini terjadi dalam setahun terakhir?</p>
                <p className="mt-1 text-sm text-ink-soft">
                  Dari {freq.days} hari bursa, kalau membeli di harga penutupan hari itu, dalam {HOLD_DAYS} hari bursa
                  berikutnya harga {ticker}:
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {freq.hitDownPct !== null && downPct !== null && (
                    <li>
                      sempat turun {formatNumber(downPct, 1)}% atau lebih pada{" "}
                      <span className="num font-semibold">{formatNumber(freq.hitDownPct, 0)}%</span> hari
                    </li>
                  )}
                  {freq.hitUpPct !== null && upPct !== null && (
                    <li>
                      sempat naik {formatNumber(upPct, 1)}% atau lebih pada{" "}
                      <span className="num font-semibold">{formatNumber(freq.hitUpPct, 0)}%</span> hari
                    </li>
                  )}
                </ul>
                <p className="mt-2 text-xs text-ink-soft">
                  Ini statistik masa lalu, bukan peluang ke depan. Biaya beli 0,15% dan jual 0,25% ikut dihitung.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "up" | "down" }) {
  return (
    <div className="border-b border-rule py-3">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className={`num mt-0.5 text-lg font-semibold ${tone ?? ""}`}>{value}</dd>
      <dd className="text-xs text-ink-soft">{note}</dd>
    </div>
  );
}
