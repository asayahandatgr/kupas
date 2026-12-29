import { z } from "zod";

export const MAX_PERIOD_YEARS = 5;
export const WARMUP_DAYS = 366;

export const BACKTEST_DEFAULTS = {
  capital: 10_000_000,
  buyFeePct: 0.15,
  sellFeePct: 0.25,
  maCross: { fast: 20, slow: 50 },
  rsi: { period: 14, buyBelow: 30, sellAbove: 70 },
  periodYears: 3,
} as const;

const int = (min: number, max: number, label: string) =>
  z
    .number({ error: `${label} harus berupa angka` })
    .int({ error: `${label} harus bilangan bulat` })
    .min(min, { error: `${label} minimal ${min}` })
    .max(max, { error: `${label} maksimal ${max}` });

const num = (min: number, max: number, label: string, unit = "") =>
  z
    .number({ error: `${label} harus berupa angka` })
    .min(min, { error: `${label} minimal ${min}${unit}` })
    .max(max, { error: `${label} maksimal ${max}${unit}` });

const maCross = z
  .object({
    type: z.literal("ma_cross"),
    fast: int(5, 200, "MA cepat"),
    slow: int(5, 200, "MA lambat"),
  })
  .refine((s) => s.fast < s.slow, {
    error: "MA cepat harus lebih kecil dari MA lambat",
    path: ["fast"],
  });

const rsiStrategy = z
  .object({
    type: z.literal("rsi"),
    period: int(2, 50, "Periode RSI"),
    buyBelow: num(1, 99, "Batas beli"),
    sellAbove: num(1, 99, "Batas jual"),
  })
  .refine((s) => s.buyBelow < s.sellAbove, {
    error: "Batas beli harus lebih kecil dari batas jual",
    path: ["buyBelow"],
  });

export const strategySchema = z.discriminatedUnion("type", [maCross, rsiStrategy]);

const isoDate = (label: string) => z.iso.date({ error: `${label} harus tanggal dengan format YYYY-MM-DD` });

export const backtestRequestSchema = z
  .object({
    ticker: z
      .string({ error: "Pilih saham" })
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}$/, { error: "Kode saham terdiri dari 4 huruf" }),
    strategy: strategySchema,
    startDate: isoDate("Tanggal mulai"),
    endDate: isoDate("Tanggal selesai"),
    capital: num(1_000_000, 10_000_000_000, "Modal awal"),
    buyFeePct: num(0, 1, "Biaya beli", "%"),
    sellFeePct: num(0, 1, "Biaya jual", "%"),
  })
  .superRefine((v, ctx) => {
    if (v.startDate >= v.endDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "Tanggal selesai harus setelah tanggal mulai" });
      return;
    }
    const limit = addYears(v.startDate, MAX_PERIOD_YEARS);
    if (v.endDate > limit) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: `Periode maksimal ${MAX_PERIOD_YEARS} tahun` });
    }
  });

export type BacktestRequest = z.infer<typeof backtestRequestSchema>;

/** Ubah issue Zod menjadi pesan per kolom, contoh { "strategy.fast": "..." }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

export function addYears(date: string, years: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
