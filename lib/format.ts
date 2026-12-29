export const EMPTY = "–";

type Num = number | null | undefined;

const isNum = (n: Num): n is number => typeof n === "number" && Number.isFinite(n);

export function formatNumber(n: Num, decimals = 0): string {
  if (!isNum(n)) return EMPTY;
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

/** Rp5.975 (tanpa spasi, sesuai gaya penulisan Indonesia). */
export function formatRupiah(n: Num, decimals = 0): string {
  if (!isNum(n)) return EMPTY;
  const sign = n < 0 ? "-" : "";
  return `${sign}Rp${formatNumber(Math.abs(n), decimals)}`;
}

/** 12,5% atau +12,5% kalau `signed`. */
export function formatPct(n: Num, decimals = 1, signed = false): string {
  if (!isNum(n)) return EMPTY;
  const body = formatNumber(n, decimals);
  const plus = signed && n > 0 ? "+" : "";
  return `${plus}${body}%`;
}

/** 73,4 jt / 1,2 M untuk volume. */
export function formatCompact(n: Num): string {
  if (!isNum(n)) return EMPTY;
  return new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const shortDateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-29" → "29 Desember 2026". */
export function formatDate(iso: string | null | undefined, short = false): string {
  if (!iso) return EMPTY;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return EMPTY;
  return (short ? shortDateFmt : dateFmt).format(d);
}

/** Arah perubahan untuk pewarnaan naik/turun. */
export function direction(n: Num): "up" | "down" | "flat" {
  if (!isNum(n) || n === 0) return "flat";
  return n > 0 ? "up" : "down";
}
