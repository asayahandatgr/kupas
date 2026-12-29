"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { addDays, addYears, BACKTEST_DEFAULTS, backtestRequestSchema, fieldErrors, WARMUP_DAYS } from "@/lib/backtest/schema";
import { formatDate, formatRupiah } from "@/lib/format";

export type TickerOption = { ticker: string; name: string; isLq45: boolean; firstDate: string; lastDate: string };

type Errors = Record<string, string>;

function defaultDates(t: TickerOption) {
  const minStart = addDays(t.firstDate, WARMUP_DAYS);
  const want = addYears(t.lastDate, -BACKTEST_DEFAULTS.periodYears);
  return { start: want < minStart ? minStart : want, end: t.lastDate, minStart };
}

export function BacktestForm({ options, initialTicker }: { options: TickerOption[]; initialTicker?: string }) {
  const router = useRouter();
  const ids = { base: useId() };
  const id = (name: string) => `${ids.base}-${name}`;

  const first = options.find((o) => o.ticker === initialTicker) ?? options.find((o) => o.ticker === "BBCA") ?? options[0];
  const [ticker, setTicker] = useState(first?.ticker ?? "");
  const [type, setType] = useState<"ma_cross" | "rsi">("ma_cross");
  const [fast, setFast] = useState(String(BACKTEST_DEFAULTS.maCross.fast));
  const [slow, setSlow] = useState(String(BACKTEST_DEFAULTS.maCross.slow));
  const [period, setPeriod] = useState(String(BACKTEST_DEFAULTS.rsi.period));
  const [buyBelow, setBuyBelow] = useState(String(BACKTEST_DEFAULTS.rsi.buyBelow));
  const [sellAbove, setSellAbove] = useState(String(BACKTEST_DEFAULTS.rsi.sellAbove));
  const initialDates = first ? defaultDates(first) : { start: "", end: "", minStart: "" };
  const [startDate, setStartDate] = useState(initialDates.start);
  const [endDate, setEndDate] = useState(initialDates.end);
  const [capital, setCapital] = useState(String(BACKTEST_DEFAULTS.capital));
  const [buyFee, setBuyFee] = useState(String(BACKTEST_DEFAULTS.buyFeePct));
  const [sellFee, setSellFee] = useState(String(BACKTEST_DEFAULTS.sellFeePct));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selected = useMemo(() => options.find((o) => o.ticker === ticker), [options, ticker]);
  const minStart = selected ? addDays(selected.firstDate, WARMUP_DAYS) : undefined;

  function onTickerChange(next: string) {
    setTicker(next);
    const opt = options.find((o) => o.ticker === next);
    if (opt) {
      const d = defaultDates(opt);
      setStartDate(d.start);
      setEndDate(d.end);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const toNum = (v: string) => (v.trim() === "" ? Number.NaN : Number(v.replace(",", ".")));
    const payload = {
      ticker,
      strategy:
        type === "ma_cross"
          ? { type, fast: toNum(fast), slow: toNum(slow) }
          : { type, period: toNum(period), buyBelow: toNum(buyBelow), sellAbove: toNum(sellAbove) },
      startDate,
      endDate,
      capital: toNum(capital),
      buyFeePct: toNum(buyFee),
      sellFeePct: toNum(sellFee),
    };

    const local = backtestRequestSchema.safeParse(payload);
    if (!local.success) {
      setErrors(fieldErrors(local.error));
      setFormError("Periksa kembali isian yang ditandai.");
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(local.data),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrors(body?.error?.fields ?? {});
        setFormError(body?.error?.message ?? "Backtest gagal dijalankan. Coba lagi.");
        setSubmitting(false);
        return;
      }
      router.push(`/backtest/${body.id}`);
    } catch {
      setFormError("Koneksi terputus. Periksa internet lalu coba lagi.");
      setSubmitting(false);
    }
  }

  if (options.length === 0) {
    return (
      <div className="border-y border-rule py-8">
        <p className="font-semibold">Belum ada data harga untuk backtest.</p>
        <p className="mt-1 text-sm text-ink-soft">Form muncul setelah data harian pertama tersimpan.</p>
      </div>
    );
  }

  const fieldProps = (name: string) => ({
    id: id(name),
    "aria-invalid": errors[name] ? (true as const) : undefined,
    "aria-describedby": errors[name] ? id(`${name}-err`) : undefined,
  });
  const err = (name: string) =>
    errors[name] ? (
      <p id={id(`${name}-err`)} className="mt-1 text-sm font-semibold down">
        {errors[name]}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl">
      {formError && (
        <div role="alert" className="mb-6 border-2 border-down bg-surface px-4 py-3">
          <p className="font-semibold">{formError}</p>
          {Object.keys(errors).length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-sm">
              {Object.entries(errors).map(([k, v]) => (
                <li key={k}>
                  <a href={`#${id(k)}`} className="link">
                    {v}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <section aria-labelledby={id("h-saham")} className="border-t-2 border-ink pt-4">
        <h2 id={id("h-saham")} className="text-xl">
          1. Saham dan periode
        </h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor={id("ticker")} className="label">
              Saham
            </label>
            <select {...fieldProps("ticker")} className="field" value={ticker} onChange={(e) => onTickerChange(e.target.value)}>
              <optgroup label="LQ45">
                {options
                  .filter((o) => o.isLq45)
                  .map((o) => (
                    <option key={o.ticker} value={o.ticker}>
                      {o.ticker}, {o.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Saham lain">
                {options
                  .filter((o) => !o.isLq45)
                  .map((o) => (
                    <option key={o.ticker} value={o.ticker}>
                      {o.ticker}, {o.name}
                    </option>
                  ))}
              </optgroup>
            </select>
            {selected && (
              <p className="mt-1 text-sm text-ink-soft">
                Data tersedia {formatDate(selected.firstDate)} sampai {formatDate(selected.lastDate)}.
              </p>
            )}
            {err("ticker")}
          </div>
          <div>
            <label htmlFor={id("startDate")} className="label">
              Tanggal mulai
            </label>
            <input
              {...fieldProps("startDate")}
              type="date"
              className="field"
              value={startDate}
              min={minStart}
              max={selected?.lastDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            {err("startDate")}
          </div>
          <div>
            <label htmlFor={id("endDate")} className="label">
              Tanggal selesai
            </label>
            <input
              {...fieldProps("endDate")}
              type="date"
              className="field"
              value={endDate}
              min={startDate || undefined}
              max={selected?.lastDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            {err("endDate")}
          </div>
          <p className="text-sm text-ink-soft sm:col-span-2">
            Periode maksimal 5 tahun. Indikator memakai 1 tahun data sebelum tanggal mulai, supaya strategi bisa
            memberi sinyal sejak hari pertama.
          </p>
        </div>
      </section>

      <section aria-labelledby={id("h-strategi")} className="mt-10 border-t-2 border-ink pt-4">
        <h2 id={id("h-strategi")} className="text-xl">
          2. Strategi
        </h2>
        <fieldset className="mt-4">
          <legend className="sr-only">Jenis strategi</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <StrategyOption
              name={id("type")}
              checked={type === "ma_cross"}
              onChange={() => setType("ma_cross")}
              title="MA Cross"
              body="Beli saat rata-rata harga jangka pendek naik melewati rata-rata jangka panjang. Jual saat turun melewatinya."
            />
            <StrategyOption
              name={id("type")}
              checked={type === "rsi"}
              onChange={() => setType("rsi")}
              title="RSI"
              body="Beli saat RSI rendah (harga sudah banyak turun), jual saat RSI tinggi (harga sudah banyak naik)."
            />
          </div>
        </fieldset>

        {type === "ma_cross" ? (
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <NumberField label="MA cepat (hari)" hint="5 sampai 200" name="strategy.fast" value={fast} onChange={setFast} fieldProps={fieldProps} err={err} />
            <NumberField label="MA lambat (hari)" hint="Harus lebih besar dari MA cepat" name="strategy.slow" value={slow} onChange={setSlow} fieldProps={fieldProps} err={err} />
          </div>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            <NumberField label="Periode RSI (hari)" hint="2 sampai 50" name="strategy.period" value={period} onChange={setPeriod} fieldProps={fieldProps} err={err} />
            <NumberField label="Beli saat RSI di bawah" hint="1 sampai 99" name="strategy.buyBelow" value={buyBelow} onChange={setBuyBelow} fieldProps={fieldProps} err={err} />
            <NumberField label="Jual saat RSI di atas" hint="Lebih besar dari batas beli" name="strategy.sellAbove" value={sellAbove} onChange={setSellAbove} fieldProps={fieldProps} err={err} />
          </div>
        )}
      </section>

      <section aria-labelledby={id("h-modal")} className="mt-10 border-t-2 border-ink pt-4">
        <h2 id={id("h-modal")} className="text-xl">
          3. Modal dan biaya
        </h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          <NumberField
            label="Modal awal (Rp)"
            hint={Number.isFinite(Number(capital)) && capital ? formatRupiah(Number(capital)) : "Rp1.000.000 sampai Rp10 miliar"}
            name="capital"
            value={capital}
            onChange={setCapital}
            fieldProps={fieldProps}
            err={err}
            step="100000"
          />
          <NumberField label="Biaya beli (%)" hint="Umumnya 0,15%" name="buyFeePct" value={buyFee} onChange={setBuyFee} fieldProps={fieldProps} err={err} step="0.01" />
          <NumberField label="Biaya jual (%)" hint="Umumnya 0,25% (termasuk pajak)" name="sellFeePct" value={sellFee} onChange={setSellFee} fieldProps={fieldProps} err={err} step="0.01" />
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          Pembelian per lot (100 lembar). Sisa uang yang tidak cukup untuk 1 lot tetap menjadi kas.
        </p>
      </section>

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t-2 border-ink pt-6">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Menghitung…" : "Jalankan backtest"}
        </button>
        <p className="text-sm text-ink-soft" aria-live="polite">
          {submitting ? "Menghitung transaksi dari data harian. Biasanya kurang dari 5 detik." : "Hasil disimpan dan bisa dibagikan lewat link."}
        </p>
      </div>
    </form>
  );
}

function StrategyOption(props: { name: string; checked: boolean; onChange: () => void; title: string; body: string }) {
  return (
    <label
      className={`flex gap-3 rounded-[3px] border p-4 ${
        props.checked ? "border-2 border-ink bg-surface" : "border-rule hover:border-ink"
      }`}
    >
      <input type="radio" name={props.name} checked={props.checked} onChange={props.onChange} className="mt-1 h-4 w-4 accent-ink" />
      <span>
        <span className="block font-semibold">{props.title}</span>
        <span className="mt-1 block text-sm text-ink-soft">{props.body}</span>
      </span>
    </label>
  );
}

type FieldPropsFn = (name: string) => { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

function NumberField(props: {
  label: string;
  hint: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  fieldProps: FieldPropsFn;
  err: (name: string) => React.ReactNode;
  step?: string;
}) {
  const fp = props.fieldProps(props.name);
  const hintId = `${fp.id}-hint`;
  return (
    <div>
      <label htmlFor={fp.id} className="label">
        {props.label}
      </label>
      <input
        {...fp}
        aria-describedby={[fp["aria-describedby"], hintId].filter(Boolean).join(" ")}
        type="number"
        inputMode="decimal"
        step={props.step ?? "1"}
        className="field num"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
      <p id={hintId} className="mt-1 text-sm text-ink-soft">
        {props.hint}
      </p>
      {props.err(props.name)}
    </div>
  );
}
