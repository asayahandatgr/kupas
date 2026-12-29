export type Series = (number | null)[];

/** Rata-rata sederhana n nilai terakhir. Nilai `null` sampai data cukup. */
export function sma(values: readonly number[], period: number): Series {
  assertPeriod(period);
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function assertPeriod(period: number) {
  if (!Number.isInteger(period) || period < 1) {
    throw new RangeError(`Periode harus bilangan bulat positif, dapat ${period}`);
  }
}
